package com.myportfy.authentication.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import jakarta.servlet.FilterChain;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Cadastro (5/h por IP) e reset de senha (20/h por IP) têm teto
 * estrito próprio: incluir um JWT válido qualquer não pode trocar
 * esse teto pelo genérico de escrita autenticada (60/min), e JWT
 * inválido/expirado (que não autentica) também não muda o ramo.
 */
class RateLimitFilterTest {

    // Mesmos padrões de produção: signup 5/h, reset 20/h, escrita
    // 60/min, conteúdo 20/min, upload de imagem 10/min, leitura por
    // id 120/min. Só a leitura de lista fica em 3/min aqui, para o
    // teste do teto (#596) não disparar centenas de requisições.
    private static final RateLimitProperties PROPERTIES =
            new RateLimitProperties(0, 10_000, 5, 20, 5, 20, 30, 120, 30, 60, 20, 10, 4, 120, 3, 60, 60);

    private enum Auth {
        NONE,
        AUTHENTICATED,
        INVALID_TOKEN
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static RateLimitFilter newFilter() {
        return new RateLimitFilter(
                new RateLimiter(PROPERTIES), new ClientIpResolver(PROPERTIES), PROPERTIES, new SimpleMeterRegistry());
    }

    private static void applyAuth(Auth auth) {
        switch (auth) {
            case NONE -> SecurityContextHolder.clearContext();
            case AUTHENTICATED -> {
                UserPrincipal principal = new UserPrincipal(42L, "alguem", Set.of());
                SecurityContextHolder.getContext()
                        .setAuthentication(
                                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
            }
                // JWT inválido/expirado não vira autenticação válida no
                // JWTAuthorizationFilter; no máximo resta um token não
                // autenticado no contexto.
            case INVALID_TOKEN -> SecurityContextHolder.getContext()
                    .setAuthentication(new UsernamePasswordAuthenticationToken("token-invalido", null));
        }
    }

    /** Dispara {@code times} requisições e devolve quantas passaram do filtro. */
    private static int fire(
            RateLimitFilter filter,
            String method,
            String path,
            String ip,
            Auth auth,
            int times,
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

    private void assertStrictLimit(String method, String path, int limit) throws Exception {
        for (Auth auth : Auth.values()) {
            MockHttpServletResponse[] last = new MockHttpServletResponse[1];
            int passed = fire(newFilter(), method, path, "203.0.113.7", auth, limit + 1, last);
            assertThat(passed).as("%s %s com auth=%s", method, path, auth).isEqualTo(limit);
            assertThat(last[0].getStatus()).isEqualTo(429);
            assertThat(last[0].getHeader("Retry-After")).isNotNull();
        }
    }

    // Regressão da #247 — coberto por este teste (auditoria #734).
    @Test
    void cadastroRespeitaCincoPorHoraComESemJwt() throws Exception {
        assertStrictLimit("POST", "/users", 5);
    }

    @Test
    void resetRespeitaVintePorHoraComESemJwt() throws Exception {
        assertStrictLimit("PUT", "/users/reset-password", 20);
    }

    // Regressão da #753: as rotas de upload são por publicId (UUID) —
    // com os padrões antigos em \d+ nenhuma casava e o upload caía no
    // bucket genérico de escrita (60/min) em vez dos 10/min. A galeria
    // (/posts/{publicId}/images) nem constava do padrão.
    @Test
    void uploadDeImagemTemTetoDedicadoMaisRestritoQueEscrita() throws Exception {
        // 10/min por conta em todas as rotas de upload, bucket único:
        // trocar de rota não multiplica a cota.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        String postId = "24941e4a-c799-48a2-a07b-5382d7eb44c1";
        String[] routes = {
            "/posts/" + postId + "/comments/upload-image",
            "/posts/" + postId + "/images",
            "/templates/me/photo",
            "/templates/me/logo",
            "/users/picture"
        };
        int passed = 0;
        for (String route : routes) {
            passed += fire(filter, "POST", route, "203.0.113.10", Auth.AUTHENTICATED, 3, last);
        }
        // 4 rotas × 3 = 12 tentativas; o bucket único barra em 10.
        assertThat(passed).isEqualTo(10);
        assertThat(last[0].getStatus()).isEqualTo(429);
        assertThat(last[0].getHeader("Retry-After")).isNotNull();
        // Escrita genérica da mesma conta continua passando: o teto
        // que estourou é o de upload, não o de escrita (60/min).
        int write = fire(filter, "POST", "/templates/me/presets", "203.0.113.10", Auth.AUTHENTICATED, 1, last);
        assertThat(write).isEqualTo(1);
    }

    // Regressão da #753: criação de conteúdo por publicId (UUID) cai
    // no bucket de conteúdo (20/min por conta), não no genérico.
    @Test
    void criacaoDeConteudoPorPublicIdTemTetoDeConteudo() throws Exception {
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        String postId = "24941e4a-c799-48a2-a07b-5382d7eb44c1";
        String commentId = "12c491d9-1859-44e7-a62d-1504d6b6a6f9";
        int passed =
                fire(filter, "POST", "/posts/" + postId + "/comments", "203.0.113.12", Auth.AUTHENTICATED, 6, last);
        passed +=
                fire(filter, "PUT", "/posts/" + postId + "/reactions/me", "203.0.113.12", Auth.AUTHENTICATED, 6, last);
        passed += fire(
                filter,
                "PUT",
                "/posts/" + postId + "/comments/" + commentId + "/reactions/me",
                "203.0.113.12",
                Auth.AUTHENTICATED,
                6,
                last);
        passed += fire(filter, "PUT", "/posts/" + postId + "/favorite", "203.0.113.12", Auth.AUTHENTICATED, 6, last);
        assertThat(passed).isEqualTo(20);
        assertThat(last[0].getStatus()).isEqualTo(429);
        // O teto que estourou é o de conteúdo: a escrita genérica da
        // mesma conta (60/min) continua passando.
        int write = fire(filter, "POST", "/templates/me/presets", "203.0.113.12", Auth.AUTHENTICATED, 1, last);
        assertThat(write).isEqualTo(1);
    }

    // Regressão da #753: leitura de detalhe por publicId NÃO entra no
    // bucket anti-enumeração (ele é só para id sequencial, que se
    // varre; UUID não é enumerável e o detalhe é barato/cacheado).
    @Test
    void reacaoEmPostNumericoTambemCaiNoBucketDeConteudo() throws Exception {
        // O controller responde 404 para id sequencial, mas o bucket é
        // consumido no filtro, antes dele: martelar a forma numérica
        // divide o mesmo teto da forma por publicId (a integração
        // RateLimitIntegrationTest.conteudoTemTetoMaisApertadoPorConta
        // prova o caminho completo).
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = fire(filter, "PUT", "/posts/999999/reactions/me", "203.0.113.10", Auth.AUTHENTICATED, 20, last);
        assertThat(passed).isEqualTo(20);
        fire(
                filter,
                "PUT",
                "/posts/" + UUID.randomUUID() + "/reactions/me",
                "203.0.113.10",
                Auth.AUTHENTICATED,
                1,
                last);
        assertThat(last[0].getStatus()).isEqualTo(429);
    }

    @Test
    void leituraDeDetalhePorPublicIdNaoTemTetoDeEnumeracao() throws Exception {
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = fire(
                filter,
                "GET",
                "/posts/24941e4a-c799-48a2-a07b-5382d7eb44c1",
                "203.0.113.13",
                Auth.AUTHENTICATED,
                121,
                last);
        assertThat(passed).isEqualTo(121);
    }

    @Test
    void seguirTemTetoDeConteudoPorConta() throws Exception {
        // Follow gera notificação: 20/min por conta (bucket de
        // conteúdo), alternando PUT/DELETE e username não multiplica.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = fire(filter, "PUT", "/users/alguem/follow", "203.0.113.11", Auth.AUTHENTICATED, 11, last);
        passed += fire(filter, "DELETE", "/users/outro/follow", "203.0.113.11", Auth.AUTHENTICATED, 11, last);
        assertThat(passed).isEqualTo(20);
        assertThat(last[0].getStatus()).isEqualTo(429);
    }

    @Test
    void leituraPorIdTemTetoPorContaContraEnumeracao() throws Exception {
        // Varrer ids em sequência (/users/1, /posts/2, ...) consome um
        // bucket só por conta, qualquer que seja a rota de leitura por
        // id: 120/min passam, a seguinte toma 429.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = 0;
        for (int i = 1; i <= 121; i++) {
            String path = i % 2 == 0 ? "/users/" + i : "/posts/" + i;
            passed += fire(filter, "GET", path, "203.0.113.12", Auth.AUTHENTICATED, 1, last);
        }
        assertThat(passed).isEqualTo(120);
        assertThat(last[0].getStatus()).isEqualTo(429);
        assertThat(last[0].getHeader("Retry-After")).isNotNull();
    }

    @Test
    void headCompartilhaOMesmoBucketReadIdDoGet() throws Exception {
        // O Spring responde HEAD em todo @GetMapping: sem o HEAD no
        // bucket, a enumeração por 200/404 escapava do teto (#508).
        // GET e HEAD consomem o MESMO bucket por conta: 60 + 60
        // passam, o HEAD seguinte toma 429.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int gets = fire(filter, "GET", "/users/42", "203.0.113.14", Auth.AUTHENTICATED, 60, last);
        int heads = fire(filter, "HEAD", "/posts/42", "203.0.113.14", Auth.AUTHENTICATED, 60, last);
        assertThat(gets + heads).isEqualTo(120);
        int extra = fire(filter, "HEAD", "/users/43", "203.0.113.14", Auth.AUTHENTICATED, 1, last);
        assertThat(extra).isEqualTo(0);
        assertThat(last[0].getStatus()).isEqualTo(429);
        assertThat(last[0].getHeader("Retry-After")).isNotNull();
    }

    @Test
    void leituraSemSegmentoDeIdForaDasListasNaoTemTeto() throws Exception {
        // Detalhe e rota por username não são leitura por id nem de
        // lista: seguem sem teto para a conta autenticada.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int detail = fire(
                filter,
                "GET",
                "/posts/9d3f1c2e-0000-4000-8000-000000000000",
                "203.0.113.13",
                Auth.AUTHENTICATED,
                200,
                last);
        int byUsername =
                fire(filter, "GET", "/users/by-username/alguem", "203.0.113.13", Auth.AUTHENTICATED, 200, last);
        assertThat(detail).isEqualTo(200);
        assertThat(byUsername).isEqualTo(200);
    }

    @Test
    void leituraDeListaTemTetoPorContaContraVarredura() throws Exception {
        // #596: as listas pagináveis compartilham um bucket só por
        // conta (3/min neste teste): trocar de lista não multiplica
        // a cota, a rejeição sai 429 com Retry-After e a métrica
        // registra o escopo read-list.
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        RateLimitFilter filter = new RateLimitFilter(
                new RateLimiter(PROPERTIES), new ClientIpResolver(PROPERTIES), PROPERTIES, registry);
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int passed = fire(filter, "GET", "/posts", "203.0.113.15", Auth.AUTHENTICATED, 1, last);
        passed += fire(filter, "GET", "/users/alguem/followers", "203.0.113.15", Auth.AUTHENTICATED, 1, last);
        passed += fire(filter, "GET", "/search", "203.0.113.15", Auth.AUTHENTICATED, 1, last);
        passed += fire(filter, "GET", "/posts", "203.0.113.15", Auth.AUTHENTICATED, 1, last);
        assertThat(passed).isEqualTo(3);
        assertThat(last[0].getStatus()).isEqualTo(429);
        assertThat(last[0].getHeader("Retry-After")).isNotNull();
        assertThat(registry.find("myportfy.rate_limit.rejected")
                        .tag("scope", "read-list")
                        .counter()
                        .count())
                .isEqualTo(1.0);
        // Escopos independentes: detalhe (sem teto) e escrita da
        // mesma conta continuam passando.
        int detail = fire(
                filter,
                "GET",
                "/posts/9d3f1c2e-0000-4000-8000-000000000000",
                "203.0.113.15",
                Auth.AUTHENTICATED,
                1,
                last);
        int write = fire(filter, "POST", "/posts", "203.0.113.15", Auth.AUTHENTICATED, 1, last);
        assertThat(detail).isEqualTo(1);
        assertThat(write).isEqualTo(1);
        // Anônimo não consome o bucket da conta (cai no anon-read).
        int anon = fire(filter, "GET", "/posts", "203.0.113.15", Auth.NONE, 5, last);
        assertThat(anon).isEqualTo(5);
    }

    @Test
    void chaveEhPorIpMisturandoComESemJwt() throws Exception {
        // Mesmo IP: requisições anônimas e autenticadas consomem o
        // mesmo bucket de cadastro, não buckets separados.
        RateLimitFilter filter = newFilter();
        MockHttpServletResponse[] last = new MockHttpServletResponse[1];
        int anon = fire(filter, "POST", "/users", "203.0.113.8", Auth.NONE, 3, last);
        int authenticated = fire(filter, "POST", "/users", "203.0.113.8", Auth.AUTHENTICATED, 3, last);
        assertThat(anon).isEqualTo(3);
        assertThat(authenticated).isEqualTo(2);
        assertThat(last[0].getStatus()).isEqualTo(429);
        // Outro IP não é afetado.
        int otherIp = fire(filter, "POST", "/users", "203.0.113.9", Auth.AUTHENTICATED, 1, last);
        assertThat(otherIp).isEqualTo(1);
    }
}
