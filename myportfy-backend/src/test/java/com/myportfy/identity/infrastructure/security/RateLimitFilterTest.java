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

    // Mesmos padrões de produção: signup 5/h, reset 20/h, escrita
    // 60/min, conteúdo 20/min, upload de imagem 10/min.
    private static final RateLimitProperties PROPERTIES =
            new RateLimitProperties(0, 10_000, 5, 20, 5, 20, 120, 30, 60, 20, 10, 4);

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
    void uploadDeImagemTemTetoDedicadoMaisRestritoQueEscrita() throws Exception {
        // 10/min por conta em todas as rotas de upload, bucket único:
        // trocar de rota não multiplica a cota.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        String[] routes = {
                "/posts/7/comments/upload-image",
                "/posts/upload-image/7",
                "/templates/me/photo",
                "/templates/me/logo",
                "/users/picture"};
        int passed = 0;
        for (String route : routes) {
            passed += fire(filter, "POST", route, "203.0.113.10",
                    Auth.AUTHENTICATED, 3, last);
        }
        assertThat(passed).isEqualTo(10);
        assertThat(last[0].getStatus()).isEqualTo(429);
        assertThat(last[0].getHeader("Retry-After")).isNotNull();
        // Escrita genérica da mesma conta continua passando: o teto
        // que estourou é o de upload, não o de escrita (60/min).
        int write = fire(filter, "POST", "/templates/me/presets",
                "203.0.113.10", Auth.AUTHENTICATED, 1, last);
        assertThat(write).isEqualTo(1);
    }

    @Test
    void seguirTemTetoDeConteudoPorConta() throws Exception {
        // Follow gera notificação: 20/min por conta (bucket de
        // conteúdo), alternando PUT/DELETE e username não multiplica.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = fire(filter, "PUT", "/users/alguem/follow",
                "203.0.113.11", Auth.AUTHENTICATED, 11, last);
        passed += fire(filter, "DELETE", "/users/outro/follow",
                "203.0.113.11", Auth.AUTHENTICATED, 11, last);
        assertThat(passed).isEqualTo(20);
        assertThat(last[0].getStatus()).isEqualTo(429);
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
