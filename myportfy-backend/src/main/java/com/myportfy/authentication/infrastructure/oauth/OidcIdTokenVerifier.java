package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Verificador de ID token OIDC compartilhado pelos provedores
 * (Google na #459, LinkedIn na #461): busca o JWKS do emissor,
 * confere a assinatura RS256 e valida emissor, audiência,
 * expiração e nonce. O cache de chaves é por URI de JWKS e vive
 * 1h, com refresh quando aparece um {@code kid} desconhecido.
 * Nenhum trecho do token entra em mensagem de erro ou log.
 */
@Component
public class OidcIdTokenVerifier {

    /** Emissor, audiência esperada, JWKS e prefixo dos códigos de erro estáveis. */
    public record Config(String issuer, String audience, String jwkSetUri, String errorPrefix) {}

    private final RestClient http;
    private final Duration cacheTtl;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, Keys> cache = new ConcurrentHashMap<>();

    @org.springframework.beans.factory.annotation.Autowired
    public OidcIdTokenVerifier(@Qualifier("oauthRestClient") RestClient http) {
        this(http, Duration.ofHours(1));
    }

    OidcIdTokenVerifier(RestClient http, Duration cacheTtl) {
        this.http = http;
        this.cacheTtl = cacheTtl;
    }

    private record Keys(Map<String, PublicKey> byKid, Instant fetchedAt) {}

    public Claims verify(Config config, String idToken, String expectedNonce) {
        String kid = headerKid(idToken, config);
        PublicKey key = keys(config).byKid().get(kid);
        if (key == null) {
            key = refresh(config).byKid().get(kid);
        }
        if (key == null) {
            throw new IllegalStateException(config.errorPrefix() + "_id_token_unknown_key");
        }
        Claims claims;
        try {
            claims = Jwts.parser()
                    .verifyWith(key)
                    .requireIssuer(config.issuer())
                    .clockSkewSeconds(60)
                    .build()
                    .parseSignedClaims(idToken)
                    .getPayload();
        } catch (RuntimeException e) {
            throw new IllegalStateException(config.errorPrefix() + "_id_token_invalid", e);
        }
        if (!claims.getAudience().contains(config.audience())) {
            throw new IllegalStateException(config.errorPrefix() + "_id_token_audience");
        }
        if (expectedNonce == null || !expectedNonce.equals(claims.get("nonce"))) {
            throw new IllegalStateException(config.errorPrefix() + "_id_token_nonce");
        }
        return claims;
    }

    private String headerKid(String idToken, Config config) {
        try {
            String[] parts = idToken.split("\\.");
            JsonNode header = objectMapper.readTree(Base64.getUrlDecoder().decode(parts[0]));
            return header.path("kid").asText();
        } catch (RuntimeException | java.io.IOException e) {
            throw new IllegalStateException(config.errorPrefix() + "_id_token_malformed", e);
        }
    }

    private Keys keys(Config config) {
        Keys cached = cache.get(config.jwkSetUri());
        if (cached != null && cached.fetchedAt().plus(cacheTtl).isAfter(Instant.now())) {
            return cached;
        }
        return refresh(config);
    }

    private Keys refresh(Config config) {
        try {
            String body = http.get().uri(config.jwkSetUri()).retrieve().body(String.class);
            JsonNode jwks = objectMapper.readTree(body);
            Map<String, PublicKey> byKid = new HashMap<>();
            KeyFactory rsa = KeyFactory.getInstance("RSA");
            for (JsonNode jwk : jwks.path("keys")) {
                if (!"RSA".equals(jwk.path("kty").asText())
                        || !"sig".equals(jwk.path("use").asText("sig"))) {
                    continue;
                }
                BigInteger modulus = new BigInteger(
                        1, Base64.getUrlDecoder().decode(jwk.path("n").asText()));
                BigInteger exponent = new BigInteger(
                        1, Base64.getUrlDecoder().decode(jwk.path("e").asText()));
                byKid.put(jwk.path("kid").asText(), rsa.generatePublic(new RSAPublicKeySpec(modulus, exponent)));
            }
            Keys keys = new Keys(byKid, Instant.now());
            cache.put(config.jwkSetUri(), keys);
            return keys;
        } catch (RuntimeException
                | java.security.GeneralSecurityException
                | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException(config.errorPrefix() + "_jwks_unavailable", e);
        }
    }
}
