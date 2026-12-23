package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.infrastructure.GoogleOAuthProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Verificação do ID token do Google (#459) sem dependência nova:
 * assinatura RS256 conferida contra o JWKS público do Google
 * (com cache e refresh quando aparece um {@code kid} novo),
 * emissor, audiência (= client id), expiração e nonce validados
 * com o JJWT que o projeto já usa. Nenhum trecho do token entra
 * em mensagem de erro ou log.
 */
@Component
public class GoogleIdTokenVerifier {

    private static final Duration KEY_CACHE_TTL = Duration.ofHours(1);

    private final GoogleOAuthProperties properties;
    private final RestClient http;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private Map<String, RSAPublicKey> keysById = Map.of();
    private Instant keysFetchedAt = Instant.EPOCH;

    public GoogleIdTokenVerifier(GoogleOAuthProperties properties, @Qualifier("oauthRestClient") RestClient http) {
        this.properties = properties;
        this.http = http;
    }

    /** Perfil declarado pelo ID token, já verificado. */
    public record VerifiedProfile(String subject, String name, String email, boolean emailVerified, String picture) {}

    public VerifiedProfile verify(String idToken, String expectedNonce) {
        String kid = readKeyId(idToken);
        RSAPublicKey key = keyFor(kid);
        Claims claims;
        try {
            claims = Jwts.parser()
                    .verifyWith(key)
                    .requireIssuer(properties.issuer())
                    .clockSkewSeconds(60)
                    .build()
                    .parseSignedClaims(idToken)
                    .getPayload();
        } catch (RuntimeException e) {
            throw new IllegalStateException("google_id_token_invalid", e);
        }
        if (!claims.getAudience().contains(properties.clientId())) {
            throw new IllegalStateException("google_id_token_audience");
        }
        Object nonce = claims.get("nonce");
        if (expectedNonce == null || !expectedNonce.equals(nonce)) {
            throw new IllegalStateException("google_id_token_nonce");
        }
        return new VerifiedProfile(
                claims.getSubject(),
                claims.get("name", String.class),
                claims.get("email", String.class),
                Boolean.TRUE.equals(claims.get("email_verified")),
                claims.get("picture", String.class));
    }

    private String readKeyId(String idToken) {
        try {
            String[] parts = idToken.split("\\.");
            JsonNode header = objectMapper.readTree(Base64.getUrlDecoder().decode(parts[0]));
            return header.get("kid").asText();
        } catch (RuntimeException | java.io.IOException e) {
            throw new IllegalStateException("google_id_token_malformed", e);
        }
    }

    private synchronized RSAPublicKey keyFor(String kid) {
        boolean stale = Instant.now().isAfter(keysFetchedAt.plus(KEY_CACHE_TTL));
        if (!keysById.containsKey(kid) || stale) {
            refreshKeys();
        }
        RSAPublicKey key = keysById.get(kid);
        if (key == null) {
            throw new IllegalStateException("google_id_token_unknown_key");
        }
        return key;
    }

    private void refreshKeys() {
        try {
            String body = http.get().uri(properties.jwkSetUri()).retrieve().body(String.class);
            JsonNode keys = objectMapper.readTree(body).get("keys");
            Map<String, RSAPublicKey> loaded = new HashMap<>();
            for (JsonNode key : keys) {
                if (!"RSA".equals(key.path("kty").asText())) {
                    continue;
                }
                BigInteger modulus = new BigInteger(
                        1, Base64.getUrlDecoder().decode(key.get("n").asText()));
                BigInteger exponent = new BigInteger(
                        1, Base64.getUrlDecoder().decode(key.get("e").asText()));
                RSAPublicKey publicKey = (RSAPublicKey)
                        KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(modulus, exponent));
                loaded.put(key.get("kid").asText(), publicKey);
            }
            keysById = Map.copyOf(loaded);
            keysFetchedAt = Instant.now();
        } catch (Exception e) {
            throw new IllegalStateException("google_jwks_unavailable", e);
        }
    }
}
