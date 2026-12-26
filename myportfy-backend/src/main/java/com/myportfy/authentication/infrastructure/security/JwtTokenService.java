package com.myportfy.authentication.infrastructure.security;

import com.myportfy.account.domain.Role;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.authentication.infrastructure.CookieProperties;
import com.myportfy.authentication.infrastructure.JwtProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import javax.crypto.SecretKey;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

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
public class JwtTokenService {

    public static final String COOKIE_NAME = "myportfy_token";
    public static final String REFRESH_COOKIE_NAME = "myportfy_refresh";

    private final SecretKey signingKey;
    private final long expiration;
    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final String refreshCookiePath;
    private final long refreshExpiration;

    public JwtTokenService(JwtProperties jwt, CookieProperties cookie) {
        String secret = jwt.secret();
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("jwt.secret não configurado: defina a variável de ambiente JWT_SECRET.");
        }
        this.signingKey = Keys.hmacShaKeyFor(sha512(secret));
        this.expiration = jwt.expiration();
        this.cookieSecure = cookie.secure();
        this.cookieSameSite = cookie.samesite();
        this.refreshCookiePath = cookie.refreshPath();
        this.refreshExpiration = jwt.refreshExpiration();
    }

    private static byte[] sha512(String secret) {
        try {
            return MessageDigest.getInstance("SHA-512").digest(secret.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-512 indisponível nesta JVM.", e);
        }
    }

    /**
     * Access token com id e roles nas claims: o filtro de autorizacao
     * monta o principal direto do token assinado, sem reler _user a
     * cada requisicao. O preco e o conhecido de JWT stateless: role
     * revogada ou conta desativada so refletem no proximo refresh
     * (access curto, 15 min; o refresh confere o banco e reemite).
     */
    public String generateToken(UserPrincipal principal) {
        Instant now = Instant.now();
        // Date só na borda: o builder do JJWT recebe java.util.Date.
        return Jwts.builder()
                .subject(principal.getUsername())
                .claim("uid", principal.getId())
                .claim(
                        "roles",
                        principal.getRoles().stream().map(Role::name).sorted().toList())
                .claim("tv", principal.getTokenVersion())
                .claim("ec", principal.isEmailConfirmed())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(expiration)))
                .signWith(signingKey, Jwts.SIG.HS512)
                .compact();
    }

    /**
     * Principal das claims, ou null se o token e invalido/expirado ou
     * foi emitido antes das claims existirem (nesse caso o filtro cai
     * para a leitura no banco, so durante a janela de 15 min do token
     * antigo).
     */
    public UserPrincipal principalFromToken(String token) {
        Claims claims = getClaims(token);
        if (claims == null
                || claims.getSubject() == null
                || claims.getExpiration() == null
                || !Instant.now().isBefore(claims.getExpiration().toInstant())) {
            return null;
        }
        Object uid = claims.get("uid");
        Object roles = claims.get("roles");
        Object emailConfirmed = claims.get("ec");
        if (!(uid instanceof Number) || !(roles instanceof List<?> roleNames) || !(emailConfirmed instanceof Boolean)) {
            return null;
        }
        try {
            Set<Role> parsed = roleNames.stream()
                    .map(name -> Role.valueOf(String.valueOf(name)))
                    .collect(Collectors.toSet());
            Object tv = claims.get("tv");
            long tokenVersion = tv instanceof Number n ? n.longValue() : 0L;
            UserPrincipal principal =
                    new UserPrincipal(((Number) uid).longValue(), claims.getSubject(), null, parsed, tokenVersion);
            principal.setEmailConfirmed((Boolean) emailConfirmed);
            return principal;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    public Boolean validateToken(String token) {
        Claims claims = getClaims(token);
        if (claims != null) {
            String username = claims.getSubject();
            // Claims do JJWT expõem Date; a comparação interna é em Instant.
            Instant expirationInstant = claims.getExpiration() == null
                    ? null
                    : claims.getExpiration().toInstant();
            return username != null
                    && expirationInstant != null
                    && Instant.now().isBefore(expirationInstant);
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

    /**
     * Cookie do refresh token: httpOnly, mesmo Secure/SameSite do access,
     * mas caminho restrito aos endpoints de auth e vida longa (a rotacao
     * e a revogacao no banco sao quem mandam na validade real).
     */
    public ResponseCookie buildRefreshCookie(String refreshToken) {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, refreshToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path(refreshCookiePath)
                .maxAge(Duration.ofMillis(refreshExpiration))
                .build();
    }

    public ResponseCookie buildClearRefreshCookie() {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path(refreshCookiePath)
                .maxAge(Duration.ZERO)
                .build();
    }

    public void addRefreshCookie(HttpServletResponse response, String refreshToken) {
        response.addHeader(
                HttpHeaders.SET_COOKIE, buildRefreshCookie(refreshToken).toString());
    }

    public void clearRefreshCookie(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildClearRefreshCookie().toString());
    }
}
