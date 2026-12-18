package com.myportfy.config.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Date;

/**
 * Emissão/validação de JWT (jjwt 0.12.x) e do cookie httpOnly de autenticação.
 *
 * <p>Assinatura HS512. O jjwt atual exige chave de pelo menos 64 bytes para
 * HS512; para não obrigar a troca imediata do {@code jwt.secret} existente
 * (que pode ser mais curto), a chave é derivada com SHA-512 do segredo
 * configurado, gerando sempre 64 bytes. Consequência: tokens emitidos pela
 * versão antiga (jjwt 0.9.1, secret em bytes crus) deixam de ser aceitos e
 * os usuários precisam logar novamente após o deploy. Para um segredo novo,
 * prefira um valor aleatório longo (64+ caracteres) via variável de ambiente
 * {@code JWT_SECRET}.</p>
 */
@Component
public class JwtUtil {

    public static final String COOKIE_NAME = "myportfy_token";

    private final SecretKey signingKey;
    private final long expiration;
    private final boolean cookieSecure;
    private final String cookieSameSite;

    public JwtUtil(@Value("${jwt.secret}") String secret,
                   @Value("${jwt.expiration}") long expiration,
                   @Value("${cookie.secure:false}") boolean cookieSecure,
                   @Value("${cookie.samesite:Lax}") String cookieSameSite) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException(
                    "jwt.secret não configurado: defina a variável de ambiente JWT_SECRET.");
        }
        this.signingKey = Keys.hmacShaKeyFor(sha512(secret));
        this.expiration = expiration;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
    }

    private static byte[] sha512(String secret) {
        try {
            return MessageDigest.getInstance("SHA-512")
                    .digest(secret.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-512 indisponível nesta JVM.", e);
        }
    }

    public String generateToken(String username) {
        Date now = new Date(System.currentTimeMillis());
        return Jwts.builder()
                .subject(username)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expiration))
                .signWith(signingKey, Jwts.SIG.HS512)
                .compact();
    }

    public Boolean validateToken(String token) {
        Claims claims = getClaims(token);
        if (claims != null) {
            String username = claims.getSubject();
            Date expirationDate = claims.getExpiration();
            Date now = new Date(System.currentTimeMillis());
            return username != null && expirationDate != null && now.before(expirationDate);
        }
        return false;
    }

    public String getUsernameFromToken(String token) {
        Claims claims = getClaims(token);
        return claims != null ? claims.getSubject() : null;
    }

    private Claims getClaims(String token) {
        try {
            return Jwts.parser()
                    .verifyWith(signingKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (Exception e) {
            return null;
        }
    }

    public long getExpiration() {
        return expiration;
    }

    /**
     * Cookie httpOnly com o token: o front não precisa (nem consegue) ler o
     * JWT via JavaScript, eliminando o armazenamento em localStorage.
     * {@code Secure} é configurável por {@code COOKIE_SECURE} (true em
     * produção HTTPS, false em dev local http).
     */
    public ResponseCookie buildAuthCookie(String token) {
        return ResponseCookie.from(COOKIE_NAME, token)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(Duration.ofMillis(expiration))
                .build();
    }

    public ResponseCookie buildClearCookie() {
        return ResponseCookie.from(COOKIE_NAME, "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
    }

    public void addAuthCookie(HttpServletResponse response, String token) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildAuthCookie(token).toString());
    }

    public void clearAuthCookie(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildClearCookie().toString());
    }
}
