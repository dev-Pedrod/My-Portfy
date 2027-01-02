package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.portfolio.infrastructure.TemplateRepository;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Beacon de visualização da página pública do portfólio (#879): a
 * visita conta uma vez por (portfólio, visitante) — por conta com
 * sessão, pelo hash do cookie visitor_id sem ela — e nenhum
 * contador é exposto: a prova lê a tabela interna direto.
 */
class PortfolioViewIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private TemplateRepository templateRepository;

    private LoginResult owner;
    private LoginResult visitor;
    private long templateId;
    private String templatePublicId;

    @BeforeEach
    void setUp() throws Exception {
        owner = registerConfirmAndLogin("dona", "dona@example.com");
        visitor = registerConfirmAndLogin("visitante", "visitante@example.com");
        mockMvc.perform(get("/templates/me").cookie(owner.cookie())).andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();
        long ownerId = userRepository.findByUsernameIgnoreCase("dona").getId();
        var template = templateRepository.findByOwnerId(ownerId).orElseThrow();
        templateId = template.getId();
        templatePublicId = template.getPublicId().toString();
    }

    private long countViews(String condition) {
        Number count = (Number) entityManager
                .createNativeQuery("select count(*) from portfolio_view where template_id = :template and " + condition)
                .setParameter("template", templateId)
                .getSingleResult();
        return count.longValue();
    }

    private static String sha256(String value) throws Exception {
        return HexFormat.of()
                .formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void visitaAutenticadaContaUmaVezPorConta() throws Exception {
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/templates/{id}/views", templatePublicId).cookie(visitor.cookie()))
                    .andExpect(status().isNoContent());
        }
        entityManager.flush();
        entityManager.clear();

        long visitorId = userRepository.findByUsernameIgnoreCase("visitante").getId();
        assertThat(countViews("viewer_user_id = " + visitorId)).isEqualTo(1);
        assertThat(countViews("visitor_key is not null")).isZero();
    }

    @Test
    void visitaAnonimaContaUmaVezPorCookie() throws Exception {
        Cookie visitorCookie = new Cookie("visitor_id", "cookie-do-visitante-123");
        for (int i = 0; i < 2; i++) {
            MvcResult result = mockMvc.perform(
                            post("/templates/{id}/views", templatePublicId).cookie(visitorCookie))
                    .andExpect(status().isNoContent())
                    .andReturn();
            // Cookie já apresentado: nenhum Set-Cookie novo.
            assertThat(result.getResponse().getHeader("Set-Cookie")).isNull();
        }
        entityManager.flush();
        entityManager.clear();

        assertThat(countViews("visitor_key = '" + sha256("cookie-do-visitante-123") + "'"))
                .isEqualTo(1);
        assertThat(countViews("viewer_user_id is not null")).isZero();
    }

    @Test
    void primeiraVisitaAnonimaSemCookieRecebeCookieEJaConta() throws Exception {
        MvcResult result = mockMvc.perform(post("/templates/{id}/views", templatePublicId))
                .andExpect(status().isNoContent())
                .andReturn();

        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertThat(setCookie).contains("visitor_id=").contains("HttpOnly").contains("Path=/;");
        String rawValue = setCookie.substring("visitor_id=".length(), setCookie.indexOf(';'));
        assertThat(rawValue).isNotBlank();

        entityManager.flush();
        entityManager.clear();
        // O banco guarda só o hash: difere do valor do cookie.
        assertThat(countViews("visitor_key = '" + sha256(rawValue) + "'")).isEqualTo(1);
        assertThat(countViews("visitor_key = '" + rawValue + "'")).isZero();
    }

    @Test
    void cookieSaiComPathRaizEVisitanteEmitidoEhReusadoNaSegundaExibicao() throws Exception {
        // #906: com Path=/api/templates, na origem direta de
        // desenvolvimento (beacon em /templates/..., sem o prefixo
        // /api que só o navegador vê atrás do proxy) o navegador
        // nunca devolvia o cookie: cada exibição gerava um
        // visitante novo e uma linha nova. O Path raiz casa com o
        // caminho visível ao navegador nas duas topologias, e os
        // demais atributos não mudam.
        MvcResult first = mockMvc.perform(post("/templates/{id}/views", templatePublicId))
                .andExpect(status().isNoContent())
                .andReturn();

        String setCookie = first.getResponse().getHeader("Set-Cookie");
        assertThat(setCookie)
                .contains("Path=/;")
                .contains("Secure")
                .contains("HttpOnly")
                .contains("SameSite=Lax")
                .doesNotContain("Path=/api");
        String rawValue = setCookie.substring("visitor_id=".length(), setCookie.indexOf(';'));

        // Segunda exibição apresentando o cookie emitido: reusa o
        // visitante — nenhum Set-Cookie novo, nenhuma linha nova.
        MvcResult second = mockMvc.perform(
                        post("/templates/{id}/views", templatePublicId).cookie(new Cookie("visitor_id", rawValue)))
                .andExpect(status().isNoContent())
                .andReturn();
        assertThat(second.getResponse().getHeader("Set-Cookie")).isNull();

        entityManager.flush();
        entityManager.clear();
        assertThat(countViews("visitor_key = '" + sha256(rawValue) + "'")).isEqualTo(1);
        assertThat(countViews("1 = 1")).isEqualTo(1);
    }

    @Test
    void sessaoInvalidaCaiNoVisitanteAnonimo() throws Exception {
        // Token inválido não autentica (e não derruba a rota
        // pública): a visita conta pelo cookie de visitante.
        MvcResult result = mockMvc.perform(post("/templates/{id}/views", templatePublicId)
                        .header("Authorization", "Bearer token-invalido")
                        .cookie(new Cookie("visitor_id", "cookie-do-visitante-123")))
                .andExpect(status().isNoContent())
                .andReturn();
        assertThat(result.getResponse().getHeader("Set-Cookie")).isNull();
        entityManager.flush();
        entityManager.clear();

        assertThat(countViews("visitor_key = '" + sha256("cookie-do-visitante-123") + "'"))
                .isEqualTo(1);
        assertThat(countViews("viewer_user_id is not null")).isZero();
    }

    @Test
    void donoNaoContaNoProprioPortfolio() throws Exception {
        mockMvc.perform(post("/templates/{id}/views", templatePublicId).cookie(owner.cookie()))
                .andExpect(status().isNoContent());
        entityManager.flush();
        entityManager.clear();

        assertThat(countViews("1 = 1")).isZero();
    }

    @Test
    void portfolioInexistenteOuIdSequencialRetorna404() throws Exception {
        mockMvc.perform(post("/templates/{id}/views", UUID.randomUUID().toString()))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/templates/{id}/views", "123")).andExpect(status().isNotFound());
    }

    @Test
    void linhaNuncaTemAsDuasChavesNemNenhuma() {
        long ownerId = userRepository.findByUsernameIgnoreCase("dona").getId();
        assertThatThrownBy(() -> entityManager
                        .createNativeQuery("insert into portfolio_view"
                                + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at)"
                                + " values (:owner, :template, :viewer, :key, current_timestamp)")
                        .setParameter("owner", ownerId)
                        .setParameter("template", templateId)
                        .setParameter("viewer", ownerId)
                        .setParameter("key", "a".repeat(64))
                        .executeUpdate())
                .isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> entityManager
                        .createNativeQuery("insert into portfolio_view"
                                + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at)"
                                + " values (:owner, :template, null, null, current_timestamp)")
                        .setParameter("owner", ownerId)
                        .setParameter("template", templateId)
                        .executeUpdate())
                .isInstanceOf(RuntimeException.class);
    }
}
