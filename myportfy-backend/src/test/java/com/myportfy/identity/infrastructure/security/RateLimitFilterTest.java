package com.myportfy.identity.infrastructure.security;

import com.myportfy.identity.api.UserPrincipal;
import com.myportfy.shared.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.application.ratelimit.RateLimitProperties;
import com.myportfy.shared.application.ratelimit.RateLimiter;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cadastro (5/h por IP) e reset de senha (20/h por IP) têm teto
 * estrito próprio: incluir um JWT válido qualquer não pode trocar
 * esse teto pelo genérico de escrita autenticada (60/min), e JWT
 * inválido/expirado (que não autentica) também não muda o ramo.
 */
class RateLimitFilterTest {

    // Mesmos padrões de produção: signup 5/h, reset 20/h, escrita 60/min.
    private static final RateLimitProperties PROPERTIES =
            new RateLimitProperties(0, 10_000, 5, 20, 5, 20, 120, 30, 60, 20, 4);

    private enum Auth { NONE, AUTHENTICATED, INVALID_TOKEN }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static RateLimitFilter newFilter() {
        return new RateLimitFilter(new RateLimiter(PROPERTIES),
                new ClientIpResolver(PROPERTIES), PROPERTIES,
                new SimpleMeterRegistry());
    }

    private static void applyAuth(Auth auth) {
        switch (auth) {
            case NONE -> SecurityContextHolder.clearContext();
            case AUTHENTICATED -> {
                UserPrincipal principal = new UserPrincipal(42L, "alguem", Set.of());
                SecurityContextHolder.getContext().setAuthentication(
                        new UsernamePasswordAuthenticationToken(
                                principal, null, principal.getAuthorities()));
            }
            // JWT inválido/expirado não vira autenticação válida no
            // JWTAuthorizationFilter; no máximo resta um token não
            // autenticado no contexto.
            case INVALID_TOKEN -> SecurityContextHolder.getContext()
                    .setAuthentication(new UsernamePasswordAuthenticationToken(
                            "token-invalido", null));
        }
    }

    /** Dispara {@code times} requisições e devolve quantas passaram do filtro. */
    private static int fire(RateLimitFilter filter, String method, String path,
                            String ip, Auth auth, int times,
                            MockHttpServletResponse[] lastResponse)
            throws Exception {
        AtomicInteger passed = new AtomicInteger();
        FilterChain chain = (request, response) -> passed.incrementAndGet();
        applyAuth(auth);
        for (int i = 0; i < times; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest(method, path);
            request.setRemoteAddr(ip);
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(request, response, chain);
            lastResponse[0] = response;
        }
        return passed.get();
    }

    private void assertStrictLimit(String method, String path, int limit)
            throws Exception {
        for (Auth auth : Auth.values()) {
            MockHttpServletResponse[] last = new MockHttpServletResponse[1];
            int passed = fire(newFilter(), method, path, "203.0.113.7", auth,
                    limit + 1, last);
            assertThat(passed).as("%s %s com auth=%s", method, path, auth)
                    .isEqualTo(limit);
            assertThat(last[0].getStatus()).isEqualTo(429);
            assertThat(last[0].getHeader("Retry-After")).isNotNull();
        }
    }

    @Test
    void cadastroRespeitaCincoPorHoraComESemJwt() throws Exception {
        assertStrictLimit("POST", "/users", 5);
    }

    @Test
    void resetRespeitaVintePorHoraComESemJwt() throws Exception {
        assertStrictLimit("PUT", "/users/reset-password", 20);
    }

    @Test
    void chaveEhPorIpMisturandoComESemJwt() throws Exception {
        // Mesmo IP: requisições anônimas e autenticadas consomem o
        // mesmo bucket de cadastro, não buckets separados.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int anon = fire(filter, "POST", "/users", "203.0.113.8",
                Auth.NONE, 3, last);
        int authenticated = fire(filter, "POST", "/users", "203.0.113.8",
                Auth.AUTHENTICATED, 3, last);
        assertThat(anon).isEqualTo(3);
        assertThat(authenticated).isEqualTo(2);
        assertThat(last[0].getStatus()).isEqualTo(429);
        // Outro IP não é afetado.
        int otherIp = fire(filter, "POST", "/users", "203.0.113.9",
                Auth.AUTHENTICATED, 1, last);
        assertThat(otherIp).isEqualTo(1);
    }
}
