package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

class FeedInteractionIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult other;
    private long postId;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("autora2", "autora2@example.com");
        other = registerConfirmAndLogin("outro2", "outro2@example.com");
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        postId = Long.parseLong(result.getResponse().getContentAsString());
    }

    @Test
    void reacaoPersisteIdempotenteEContabiliza() throws Exception {
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.reactedByMe").value(true));
        // Repetir PUT não duplica nem soma.
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1));
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactionCount").value(1))
                .andExpect(jsonPath("$.content[0].reactedByMe").value(true))
                .andExpect(jsonPath("$.content[0].reactionTypes[0]").value("LIGHTNING"));
        // Detalhe do post (modal) traz minha reação igual ao feed.
        mockMvc.perform(get("/posts/" + postId).cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactedByMe").value(true))
                .andExpect(jsonPath("$.myReactionType").value("LIGHTNING"))
                .andExpect(jsonPath("$.reactionTypes[0]").value("LIGHTNING"));
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].user.username").value("outro2"));
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"NOPE\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_REACTION_TYPE"));
        mockMvc.perform(delete("/posts/" + postId + "/reactions/me").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(0));
        mockMvc.perform(delete("/posts/" + postId + "/reactions/me").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(0));
    }

    @Test
    void comentariosComRespostasSoftDeleteEContador() throws Exception {
        MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Primeiro!\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.depth").value(0))
                .andReturn();
        String rootId = extractPublicId(created);
        MvcResult reply = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Resposta\",\"parentPublicId\":\"" + rootId + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.depth").value(1))
                .andReturn();
        String replyId = extractPublicId(reply);

        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].replyCount").value(1))
                .andExpect(jsonPath("$.items[0].replies[0].content").value("Resposta"));
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(jsonPath("$.content[0].commentCount").value(2));

        // Editar comentário alheio é proibido; o próprio edita.
        mockMvc.perform(put("/posts/" + postId + "/comments/" + rootId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"hack\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/posts/" + postId + "/comments/" + rootId)
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Editado\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("Editado"));

        // Soft delete mantém a árvore com placeholder e ajusta o contador.
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + rootId).cookie(other.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(jsonPath("$.items[0].deleted").value(true))
                .andExpect(jsonPath("$.items[0].replies[0].publicId").value(replyId));
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(jsonPath("$.content[0].commentCount").value(1));
    }

    @Test
    void cadeiaDeRespostasAteProfundidade25() throws Exception {
        String parentId = null;
        for (int depth = 0; depth <= 25; depth++) {
            String body = parentId == null
                    ? "{\"content\":\"Nivel 0\"}"
                    : "{\"content\":\"Nivel " + depth + "\",\"parentPublicId\":\"" + parentId + "\"}";
            MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                            .cookie(other.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.depth").value(depth))
                    .andReturn();
            parentId = extractPublicId(created);
        }
        // replyCount conta só filhos diretos: numa cadeia cada nível tem 1,
        // mesmo com 25 descendentes abaixo da raiz.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].replyCount").value(1))
                .andExpect(jsonPath("$.items[0].replies[0].depth").value(1))
                .andExpect(jsonPath("$.items[0].replies[0].replyCount").value(1));
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(jsonPath("$.content[0].commentCount").value(26));
    }

    @Test
    void notificacoesDeReacaoEComentarioSemNotificarSiMesmo() throws Exception {
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Oi\"}"))
                .andExpect(status().isCreated());
        // Autor reage no próprio post: não gera para si.
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        // Listener é AFTER_COMMIT: commita a tx do teste para ele disparar
        // de verdade e limpa tudo depois para não vazar para os outros testes.
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            mockMvc.perform(get("/notifications/unread-count").cookie(author.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.unread").value(2));
            MvcResult list = mockMvc.perform(get("/notifications").cookie(author.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items.length()").value(2))
                    .andReturn();
            String firstId = extractFirstNotificationPublicId(list);
            mockMvc.perform(post("/notifications/" + firstId + "/read").cookie(author.cookie()))
                    .andExpect(status().isNoContent());
            mockMvc.perform(get("/notifications/unread-count").cookie(author.cookie()))
                    .andExpect(jsonPath("$.unread").value(1));
            mockMvc.perform(post("/notifications/" + firstId + "/read").cookie(other.cookie()))
                    .andExpect(status().isNotFound());
            mockMvc.perform(post("/notifications/read-all").cookie(author.cookie()))
                    .andExpect(status().isNoContent());
            mockMvc.perform(get("/notifications/unread-count").cookie(author.cookie()))
                    .andExpect(jsonPath("$.unread").value(0));
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from comment_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from post_comments").executeUpdate();
            entityManager.createNativeQuery("delete from post_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in ('autora2','outro2')")
                    .executeUpdate();
            TestTransaction.flagForCommit();
            TestTransaction.end();
            TestTransaction.start();
        }
    }

    /** #571: a criação de comentário devolve o publicId (UUID). */
    private String extractPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private long extractId(MvcResult result) throws Exception {
        String body = result.getResponse().getContentAsString();
        int start = body.indexOf("\"id\":") + 5;
        int end = body.indexOf(',', start);
        return Long.parseLong(body.substring(start, end).trim());
    }

    private String extractFirstNotificationPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.items[0].publicId");
    }

    @Test
    void comentarioTemReacaoRelevanciaEImagemEAutorDoPostApaga() throws Exception {
        MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Com imagem\",\"imageUrl\":\"https://example.com/a.gif\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value("https://example.com/a.gif"))
                .andReturn();
        String commentId = extractPublicId(created);
        mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"CLAP\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.type").value("CLAP"));
        mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("sort", "relevant")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].reactionCount").value(1))
                .andExpect(jsonPath("$.items[0].myReactionType").value("CLAP"))
                .andExpect(jsonPath("$.items[0].reactionTypes[0]").value("CLAP"))
                .andExpect(jsonPath("$.items[0].createdAt").exists());
        // Autor do post apaga comentário de outro no próprio post.
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + commentId).cookie(author.cookie()))
                .andExpect(status().isNoContent());
    }
}
