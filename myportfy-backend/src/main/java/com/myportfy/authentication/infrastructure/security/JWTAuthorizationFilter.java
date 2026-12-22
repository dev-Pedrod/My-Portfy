package com.myportfy.authentication.infrastructure.security;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.application.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Autentica a requisição a partir do JWT, aceitando tanto o header
 * {@code Authorization: Bearer <token>} (compatibilidade) quanto o cookie
 * httpOnly {@code myportfy_token} emitido no login.
 */
public class JWTAuthorizationFilter extends OncePerRequestFilter {

    private final JwtTokenService jwtTokenService;
    private final UserService userService;
    private final TokenVersionRegistry tokenVersions;

    public JWTAuthorizationFilter(
            JwtTokenService jwtTokenService, UserService userService, TokenVersionRegistry tokenVersions) {
        this.jwtTokenService = jwtTokenService;
        this.userService = userService;
        this.tokenVersions = tokenVersions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {

        String token = extractToken(request);
        if (token != null) {
            UsernamePasswordAuthenticationToken auth = getAuthentication(token);
            if (auth != null) {
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        }
        chain.doFilter(request, response);
    }

    private String extractToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            return header.substring(7);
        }
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            return Arrays.stream(cookies)
                    .filter(cookie -> JwtTokenService.COOKIE_NAME.equals(cookie.getName()))
                    .map(Cookie::getValue)
                    .filter(value -> value != null && !value.isBlank())
                    .findFirst()
                    .orElse(null);
        }
        return null;
    }

    private UsernamePasswordAuthenticationToken getAuthentication(String token) {
        // Caminho quente: principal direto das claims assinadas
        // (id/username/roles), zero query de autenticacao.
        UserPrincipal principal = jwtTokenService.principalFromToken(token);
        if (principal != null) {
            // Senha trocada/resetada depois da emissao revoga o access:
            // a claim tv precisa ser a versao vigente do usuario.
            if (!tokenVersions.isCurrent(principal.getId(), principal.getTokenVersion())) {
                return null;
            }
            return new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        }
        // Token antigo, sem claims: valida e le o usuario uma vez,
        // como antes. Some sozinho quando esses tokens expirarem.
        if (Boolean.TRUE.equals(jwtTokenService.validateToken(token))) {
            String username = jwtTokenService.getUsernameFromToken(token);
            try {
                UserDetails user = userService.loadUserByUsername(username);
                return new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
            } catch (UsernameNotFoundException e) {
                return null;
            }
        }
        return null;
    }
}
