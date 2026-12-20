package com.myportfy.identity.infrastructure.security;
import com.myportfy.identity.application.JwtUtil;

import com.myportfy.identity.application.TokenVersionRegistry;
import com.myportfy.identity.application.UserService;
import com.myportfy.identity.api.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;

/**
 * Autentica a requisição a partir do JWT, aceitando tanto o header
 * {@code Authorization: Bearer <token>} (compatibilidade) quanto o cookie
 * httpOnly {@code myportfy_token} emitido no login.
 */
public class JWTAuthorizationFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final TokenVersionRegistry tokenVersions;

    public JWTAuthorizationFilter(JwtUtil jwtUtil, UserService userService,
                                  TokenVersionRegistry tokenVersions) {
        this.jwtUtil = jwtUtil;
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
                    .filter(cookie -> JwtUtil.COOKIE_NAME.equals(cookie.getName()))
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
        UserPrincipal principal = jwtUtil.principalFromToken(token);
        if (principal != null) {
            // Senha trocada/resetada depois da emissao revoga o access:
            // a claim tv precisa ser a versao vigente do usuario.
            if (!tokenVersions.isCurrent(principal.getId(),
                    principal.getTokenVersion())) {
                return null;
            }
            return new UsernamePasswordAuthenticationToken(
                    principal, null, principal.getAuthorities());
        }
        // Token antigo, sem claims: valida e le o usuario uma vez,
        // como antes. Some sozinho quando esses tokens expirarem.
        if (Boolean.TRUE.equals(jwtUtil.validateToken(token))) {
            String username = jwtUtil.getUsernameFromToken(token);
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
