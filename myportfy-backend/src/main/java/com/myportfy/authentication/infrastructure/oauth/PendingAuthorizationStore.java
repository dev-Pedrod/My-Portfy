package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.infrastructure.CookieProperties;
import com.myportfy.authentication.infrastructure.JwtProperties;
import com.myportfy.authentication.infrastructure.OAuthProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Guarda a tentativa de login social em cookie assinado: a
 * autenticação do produto é stateless (JWT), sem sessão de servidor
 * onde state/PKCE/nonce pudessem morar. O valor é
 * base64url(payload).base64url(HMAC-SHA256) com chave derivada do
 * segredo do JWT — integridade conferida no callback, então o
 * {@code code_verifier} não pode ser forjado nem trocado. Cookie
 * httpOnly, SameSite=Lax (sobrevive ao redirect de volta do
 * provedor), caminho restrito ao fluxo e validade de 10 minutos.
 * O conteúdo nunca é logado.
 */
@Component
public class PendingAuthorizationStore {

    public static final String COOKIE_NAME = "oauth_pending";
    public static final Duration TTL = Duration.ofMinutes(10);

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final SecretKeySpec signingKey;
    private final CookieProperties cookie;
    private final OAuthProperties oauth;

    public PendingAuthorizationStore(JwtProperties jwt, CookieProperties cookie, OAuthProperties oauth) {
        this.signingKey =
                new SecretKeySpec(("oauth-pending:" + jwt.secret()).getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        this.cookie = cookie;
        this.oauth = oauth;
    }

    public void save(HttpServletResponse response, PendingAuthorization pending) {
        response.addHeader(
                HttpHeaders.SET_COOKIE, buildCookie(encode(pending), TTL).toString());
    }

    public Optional<PendingAuthorization> read(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(candidate -> COOKIE_NAME.equals(candidate.getName()))
                .findFirst()
                .flatMap(candidate -> decode(candidate.getValue()));
    }

    public void clear(HttpServletResponse response) {
        response.addHeader(
                HttpHeaders.SET_COOKIE, buildCookie("", Duration.ZERO).toString());
    }

    private ResponseCookie buildCookie(String value, Duration maxAge) {
        // Caminho configurável como o do refresh: atrás do proxy
        // /api do Netlify, o navegador só devolve o cookie se o
        // caminho casar com o da requisição proxied.
        return ResponseCookie.from(COOKIE_NAME, value)
                .httpOnly(true)
                .secure(cookie.secure())
                .sameSite(cookie.samesite())
                .path(oauth.pendingCookiePath())
                .maxAge(maxAge)
                .build();
    }

    private String encode(PendingAuthorization pending) {
        try {
            byte[] payload = objectMapper.writeValueAsBytes(pending);
            return base64(payload) + "." + base64(sign(payload));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not encode pending authorization", e);
        }
    }

    private Optional<PendingAuthorization> decode(String value) {
        if (value == null || value.isBlank()) {
            return Optional.empty();
        }
        int separator = value.indexOf('.');
        if (separator < 0) {
            return Optional.empty();
        }
        try {
            byte[] payload = Base64.getUrlDecoder().decode(value.substring(0, separator));
            byte[] signature = Base64.getUrlDecoder().decode(value.substring(separator + 1));
            if (!MessageDigest.isEqual(sign(payload), signature)) {
                return Optional.empty();
            }
            PendingAuthorization pending = objectMapper.readValue(payload, PendingAuthorization.class);
            if (pending.expired(System.currentTimeMillis() / 1000)) {
                return Optional.empty();
            }
            return Optional.of(pending);
        } catch (IllegalArgumentException | java.io.IOException e) {
            return Optional.empty();
        }
    }

    private byte[] sign(byte[] payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(signingKey);
            return mac.doFinal(payload);
        } catch (Exception e) {
            throw new IllegalStateException("Could not sign pending authorization", e);
        }
    }

    private static String base64(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
