package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #571: comentário só por identificador público — as respostas
 * expõem publicId (sem id numérico), as escritas resolvem o UUID e
 * a notificação de comentário carrega o commentPublicId.
 */
class CommentPublicIdIntegrationTest extends IntegrationTestSupport {

    private static final String UUID_REGEX =
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

    private String createPost(LoginResult author) throws Exception {
        return mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post dos comentários\",\"content\":\"conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    private MvcResult createComment(LoginResult author, String postId, String body) throws Exception {
        return mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
    }

    @Test
    void comentarioSoPorPublicId() throws Exception {
        LoginResult author = registerConfirmAndLogin("com-autor", "com.autor@test.dev");
        LoginResult other = registerConfirmAndLogin("com-outro", "com.outro@test.dev");
        String postId = createPost(author);

        MvcResult created = createComment(other, postId, "{\"content\":\"Primeiro comentário\"}");
        String commentPublicId =
                com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.publicId");

        // Criação: publicId presente, id numérico ausente.
        MvcResult second = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Segundo comentário\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publicId", org.hamcrest.Matchers.matchesPattern(UUID_REGEX)))
                .andExpect(jsonPath("$.id").doesNotExist())
                // #926: nem o publicId do post volta no comentário —
                // quem chamou já está na rota do post.
                .andExpect(jsonPath("$.postPublicId").doesNotExist())
                .andExpect(jsonPath("$.postId").doesNotExist())
                .andReturn();
        String secondPublicId =
                com.jayway.jsonpath.JsonPath.read(second.getResponse().getContentAsString(), "$.publicId");

        // Resposta pelo publicId do pai (parentPublicId).
        createComment(author, postId, "{\"content\":\"Resposta\",\"parentPublicId\":\"" + commentPublicId + "\"}");

        // Lista: raízes só com publicId e sem a árvore aninhada (#606).
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].publicId").value(commentPublicId))
                .andExpect(jsonPath("$.items[0].id").doesNotExist())
                .andExpect(jsonPath("$.items[0].replies").doesNotExist());

        // Fio plano: a resposta vem com parentPublicId e replyTo, sem
        // id numérico, e com a menção automática ao autor respondido.
        mockMvc.perform(get("/posts/" + postId + "/comments/" + commentPublicId + "/replies")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[1].parentPublicId").value(commentPublicId))
                .andExpect(jsonPath("$.items[1].parentId").doesNotExist())
                .andExpect(jsonPath("$.items[1].content").value("@com-outro Resposta"))
                .andExpect(jsonPath("$.items[1].replyTo.username").value("com-outro"))
                // #926: replyTo só com o username do autor respondido.
                .andExpect(jsonPath("$.items[1].replyTo.publicId").doesNotExist());

        // Escrita pelo publicId: reação funciona (pelo lote, #789).
        reactToCommentViaBatch(author, commentPublicId, "\u2764\uFE0F").andExpect(status().isOk());

        // A notificação nasce em listener AFTER_COMMIT: commita a tx
        // do teste para ela existir e limpa as tabelas no finally.
        org.springframework.test.context.transaction.TestTransaction.flagForCommit();
        org.springframework.test.context.transaction.TestTransaction.end();
        try {
            // Mais recente primeiro: a do segundo comentário, depois a do primeiro.
            mockMvc.perform(get("/notifications").cookie(author.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].commentPublicId").value(secondPublicId))
                    .andExpect(jsonPath("$.items[1].commentPublicId").value(commentPublicId));
        } finally {
            org.springframework.test.context.transaction.TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from comment_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from post_comments").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager.flush();
            entityManager.clear();
        }
    }
}
