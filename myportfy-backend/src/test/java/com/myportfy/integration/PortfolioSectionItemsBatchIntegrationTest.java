package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Regressão do N+1 de itens de seção: abrir o portfólio (público ou
 * editor) não pode custar uma query de itens por seção. Com 20 seções
 * (máximo aceito), o total de statements continua fixo e pequeno.
 */
class PortfolioSectionItemsBatchIntegrationTest extends IntegrationTestSupport {

    private static final int SECTIONS = 20;
    // Teto folgado para auth + usuário + template/seções + itens em lote;
    // o N+1 antigo passava de 25 statements com 20 seções.
    private static final long MAX_STATEMENTS = 10;

    private String portfolioJson(int sections) {
        StringBuilder json = new StringBuilder(
                """
                {"displayName": "Maria Dev", "headline": "Headline", "bio": "Bio",
                 "sections": [""");
        for (int i = 0; i < sections; i++) {
            if (i > 0) {
                json.append(',');
            }
            json.append(
                    """
                    {"type": "CUSTOM", "title": "Seção %d", "visible": true, "sortOrder": %d,
                     "items": [{"title": "Item %d-a", "sortOrder": 0},
                               {"title": "Item %d-b", "sortOrder": 1}]}
                    """
                            .formatted(i, i, i, i));
        }
        return json.append("]}").toString();
    }

    private Statistics statistics() {
        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        return statistics;
    }

    @Test
    void portfolioComMuitasSecoesCarregaItensEmLote() throws Exception {
        LoginResult owner = registerConfirmAndLogin("maria", "maria@example.com");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson(SECTIONS)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections", hasSize(SECTIONS)));

        Statistics statistics = statistics();

        // Público (cache miss: Redis desativado no perfil test).
        entityManager.flush();
        entityManager.clear();
        statistics.clear();
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections", hasSize(SECTIONS)))
                .andExpect(jsonPath("$.sections[0].items", hasSize(2)))
                .andExpect(jsonPath("$.sections[19].items[1].title").value("Item 19-b"));
        long publicStatements = statistics.getPrepareStatementCount();
        System.out.println("[perf] GET /templates/by-username/maria (20 seções): " + publicStatements + " statements");
        assertThat(publicStatements).isLessThanOrEqualTo(MAX_STATEMENTS);

        // Editor (autenticado: inclui as queries do filtro JWT).
        entityManager.flush();
        entityManager.clear();
        statistics.clear();
        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections", hasSize(SECTIONS)))
                .andExpect(jsonPath("$.sections[19].items[0].title").value("Item 19-a"));
        long editorStatements = statistics.getPrepareStatementCount();
        System.out.println("[perf] GET /templates/me (20 seções): " + editorStatements + " statements");
        assertThat(editorStatements).isLessThanOrEqualTo(MAX_STATEMENTS);
    }
}
