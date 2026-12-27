package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.myportfy.media.application.ImageStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

class FeedInteractionIntegrationTest extends IntegrationTestSupport {

    // URL de upload do storage (fixture): desde a #748 a imageUrl de
    // comentário só aceita URL dos provedores — o stub reconhece esta.
    private static final String COMMENT_IMAGE_URL = "https://myportfy-test.s3.sa-east-1.amazonaws.com/comments/a.gif";

    @MockitoBean
    private ImageStorageService storage;

    private LoginResult author;
    private LoginResult other;
    private String postId;

    @BeforeEach
    void stubStorage() {
        org.mockito.Mockito.lenient()
                .when(storage.isStorageUrl(org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(invocation -> COMMENT_IMAGE_URL.equals(invocation.getArgument(0)));
    }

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
        postId = result.getResponse().getContentAsString();
    }

    @Test
    void reacaoPersisteIdempotenteEContabiliza() throws Exception {
        reactToPostViaBatch(other, postId, "\u26A1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                // #926: o item do lote não traz mais reactedByMe nem
                // code — o meu emoji no `type` é a prova da aplicação.
                .andExpect(jsonPath("$.results[0].type").value("\u26A1"))
                .andExpect(jsonPath("$.results[0].reactedByMe").doesNotExist())
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        // Repetir o gesto no lote não duplica nem soma.
        reactToPostViaBatch(other, postId, "\u26A1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1));
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactionCount").value(1))
                .andExpect(jsonPath("$.content[0].reactedByMe").value(true))
                .andExpect(jsonPath("$.content[0].reactionSummary[0].emoji").value("\u26A1"));
        // Detalhe do post (modal) traz minha reação igual ao feed.
        mockMvc.perform(get("/posts/" + postId).cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactedByMe").value(true))
                .andExpect(jsonPath("$.myReaction").value("\u26A1"))
                .andExpect(jsonPath("$.reactionSummary[0].emoji").value("\u26A1"));
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].user.username").value("outro2"));
        // Tipo inválido: o item é descartado com o código, sem aplicar.
        reactToPostViaBatch(other, postId, "NOPE")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        reactToPostViaBatch(other, postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(0));
        reactToPostViaBatch(other, postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(0));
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
                .andExpect(jsonPath("$.items[0].replies").doesNotExist());
        // A resposta vem no fio plano, com a menção automática ao
        // autor respondido prefixada ao conteúdo (#606).
        mockMvc.perform(get("/posts/" + postId + "/comments/" + rootId + "/replies")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[1].content").value("@outro2 Resposta"))
                .andExpect(jsonPath("$.items[1].replyTo.username").value("outro2"));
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

        // Soft delete mantém o fio com placeholder e ajusta o contador.
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + rootId).cookie(other.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(jsonPath("$.items[0].deleted").value(true));
        mockMvc.perform(get("/posts/" + postId + "/comments/" + rootId + "/replies")
                        .cookie(author.cookie()))
                .andExpect(jsonPath("$.items[1].publicId").value(replyId));
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(jsonPath("$.content[0].commentCount").value(1));
    }

    @Test
    void cadeiaDeRespostasAteProfundidade25() throws Exception {
        String parentId = null;
        String rootPublicId = null;
        String nivel24Id = null;
        for (int depth = 0; depth <= 25; depth++) {
            String body = parentId == null
                    ? "{\"content\":\"Nivel 0\"}"
                    : "{\"content\":\"Nivel " + depth + "\",\"parentPublicId\":\"" + parentId + "\"}";
            MvcResult created = mockMvc.perform(post("/posts/" + postId + "/comments")
                            .cookie(other.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isCreated())
                    // #606: responder nunca cria nível novo — toda
                    // resposta nasce com depth 1, irmã no mesmo fio.
                    .andExpect(jsonPath("$.depth").value(depth == 0 ? 0 : 1))
                    .andReturn();
            parentId = extractPublicId(created);
            if (depth == 0) rootPublicId = parentId;
            if (depth == 24) nivel24Id = parentId;
        }
        // replyCount da raiz é o fio inteiro: 25 respostas irmãs.
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].replyCount").value(25));
        // E o fio inteiro vem plano: raiz + 25 respostas, todas depth 1.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + rootPublicId + "/replies")
                        .param("limit", "50")
                        .cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(26))
                .andExpect(jsonPath("$.items[25].depth").value(1))
                // #926: o salto para o pai usa o parentPublicId do
                // próprio item — o replyTo só traz o username.
                .andExpect(jsonPath("$.items[25].parentPublicId").value(nivel24Id))
                .andExpect(jsonPath("$.items[25].replyTo.publicId").doesNotExist());
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(jsonPath("$.content[0].commentCount").value(26));
    }

    @Test
    void notificacoesDeReacaoEComentarioSemNotificarSiMesmo() throws Exception {
        reactToPostViaBatch(other, postId, "\u26A1").andExpect(status().isOk());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Oi\"}"))
                .andExpect(status().isCreated());
        // Autor reage no próprio post: não gera para si.
        reactToPostViaBatch(author, postId, "\u26A1").andExpect(status().isOk());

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
                        .content("{\"content\":\"Com imagem\",\"imageUrl\":\"" + COMMENT_IMAGE_URL + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value(COMMENT_IMAGE_URL))
                .andReturn();
        String commentId = extractPublicId(created);
        reactToCommentViaBatch(author, commentId, "\uD83D\uDC4F")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].type").value("\uD83D\uDC4F"));
        mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("sort", "relevant")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].reactionCount").value(1))
                .andExpect(jsonPath("$.items[0].myReaction").value("\uD83D\uDC4F"))
                .andExpect(jsonPath("$.items[0].reactionSummary[0].emoji").value("\uD83D\uDC4F"))
                .andExpect(jsonPath("$.items[0].createdAt").exists());
        // Autor do post apaga comentário de outro no próprio post.
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + commentId).cookie(author.cookie()))
                .andExpect(status().isNoContent());
    }
}
