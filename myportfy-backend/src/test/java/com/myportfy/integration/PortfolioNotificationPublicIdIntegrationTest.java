package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #570: portfólio, presets e notificações só por publicId — nenhum id
 * sequencial sai das respostas, e as escritas endereçadas (excluir
 * preset, marcar notificação como lida) resolvem o identificador
 * público.
 */
class PortfolioNotificationPublicIdIntegrationTest extends IntegrationTestSupport {

    @Test
    void portfolioExpoePublicIdSemIdNumerico() throws Exception {
        LoginResult owner = registerConfirmAndLogin("dono-portfolio", "dono-portfolio@example.com");

        mockMvc.perform(get("/templates/by-username/dono-portfolio"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").isString())
                .andExpect(jsonPath("$.id").doesNotExist())
                .andExpect(jsonPath("$.sections[0].id").doesNotExist());

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").isString())
                .andExpect(jsonPath("$.id").doesNotExist());
    }

    @Test
    void presetNasceComPublicIdEApagaPorEle() throws Exception {
        LoginResult owner = registerConfirmAndLogin("dono-preset", "dono-preset@example.com");
        String preset =
                """
                {"name":"Montagem publica","section":{"type":"CUSTOM","title":"Montagem",
                 "visible":true,"items":[{"kind":"CARD","title":"Card","sortOrder":0}]}}
                """;
        MvcResult created = mockMvc.perform(post("/templates/me/presets")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(preset))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publicId").isString())
                .andExpect(jsonPath("$.id").doesNotExist())
                .andReturn();
        String publicId =
                com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.publicId");

        mockMvc.perform(delete("/templates/me/presets/" + publicId).cookie(owner.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/templates/me/presets").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void notificacaoExpoePublicIdEMarcaLidaPorEle() throws Exception {
        LoginResult author = registerConfirmAndLogin("autor-notif-pub", "autor-notif-pub@example.com");
        LoginResult other = registerConfirmAndLogin("outro-notif-pub", "outro-notif-pub@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post da notificacao publica\",\"content\":\"texto\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        long postId = Long.parseLong(created.getResponse().getContentAsString());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario que notifica\"}"))
                .andExpect(status().isCreated());

        // O listener de notificação é AFTER_COMMIT: commita para ele
        // disparar e limpa na mão no fim (padrão da casa).
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            MvcResult list = mockMvc.perform(get("/notifications").cookie(author.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].publicId").isString())
                    .andExpect(jsonPath("$.items[0].id").doesNotExist())
                    .andExpect(jsonPath("$.items[0].postId").doesNotExist())
                    .andExpect(jsonPath("$.items[0].commentId").doesNotExist())
                    .andExpect(jsonPath("$.items[0].postPublicId").isString())
                    .andExpect(jsonPath("$.items[0].commentPublicId").isString())
                    .andReturn();
            String notificationPublicId =
                    com.jayway.jsonpath.JsonPath.read(list.getResponse().getContentAsString(), "$.items[0].publicId");

            mockMvc.perform(post("/notifications/" + notificationPublicId + "/read")
                            .cookie(author.cookie()))
                    .andExpect(status().isNoContent());
            mockMvc.perform(get("/notifications/unread-count").cookie(author.cookie()))
                    .andExpect(jsonPath("$.unread").value(0));
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from comment_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from post_comments").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            // O commit deste teste nao pode vazar sessao/usuario para os
            // demais: RefreshTokenIntegrationTest conta os tokens do banco.
            entityManager
                    .createNativeQuery("delete from refresh_token where user_id in"
                            + " (select id from _user where username in"
                            + " ('autor-notif-pub', 'outro-notif-pub'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user_roles where _user_id in"
                            + " (select id from _user where username in"
                            + " ('autor-notif-pub', 'outro-notif-pub'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _confirmation_token where _user_id in"
                            + " (select id from _user where username in"
                            + " ('autor-notif-pub', 'outro-notif-pub'))")
                    .executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in ('autor-notif-pub', 'outro-notif-pub')")
                    .executeUpdate();
            entityManager.flush();
            TestTransaction.flagForCommit();
            TestTransaction.end();
        }
    }
}
