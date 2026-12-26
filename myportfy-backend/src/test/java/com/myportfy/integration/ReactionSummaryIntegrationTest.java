package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * O item aplicado do lote de reações traz os tipos presentes após a
 * mutação (reactionTypes), para o resumo de emojis do front não
 * manter o tipo removido ou trocado (#429). Desde a #789 o lote é
 * o único caminho de escrita de reação.
 */
class ReactionSummaryIntegrationTest extends IntegrationTestSupport {

    @Test
    void resumoDoPostRefleteRemocaoETroca() throws Exception {
        LoginResult author = registerConfirmAndLogin("resumo-autor", "resumo-autor@example.com");
        LoginResult ana = registerConfirmAndLogin("resumo-ana", "resumo-ana@example.com");
        LoginResult beto = registerConfirmAndLogin("resumo-beto", "resumo-beto@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        reactPost(ana, postId, "CLAP", 1, "CLAP");
        reactPost(beto, postId, "LIKE", 2, "LIKE", "CLAP");

        // Ana remove: CLAP era só dela, some do resumo; LIKE do Beto fica.
        reactToPostViaBatch(ana, postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].reactionTypes.length()").value(1))
                .andExpect(jsonPath("$.results[0].reactionTypes[0]").value("LIKE"));

        reactPost(ana, postId, "LIKE", 2, "LIKE");
        // Ana troca LIKE por IDEA: LIKE continua (é do Beto) e IDEA entra.
        reactPost(ana, postId, "IDEA", 2, "LIKE", "IDEA");
    }

    @Test
    void resumoDoComentarioRefleteRemocaoETroca() throws Exception {
        LoginResult author = registerConfirmAndLogin("resumo-cautor", "resumo-cautor@example.com");
        LoginResult ana = registerConfirmAndLogin("resumo-cana", "resumo-cana@example.com");
        LoginResult beto = registerConfirmAndLogin("resumo-cbeto", "resumo-cbeto@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        MvcResult comment = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(beto.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentId = extractPublicId(comment);

        reactComment(ana, commentId, "CLAP", 1, "CLAP");
        reactComment(beto, commentId, "LIKE", 2, "LIKE", "CLAP");

        reactToCommentViaBatch(ana, commentId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].reactionTypes.length()").value(1))
                .andExpect(jsonPath("$.results[0].reactionTypes[0]").value("LIKE"));

        reactComment(ana, commentId, "LIKE", 2, "LIKE");
        reactComment(ana, commentId, "IDEA", 2, "LIKE", "IDEA");
    }

    private void reactPost(LoginResult user, String postId, String type, int count, String... types) throws Exception {
        var result = reactToPostViaBatch(user, postId, type)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].reactionCount").value(count))
                .andExpect(jsonPath("$.results[0].reactionTypes.length()").value(types.length));
        for (int i = 0; i < types.length; i++) {
            result.andExpect(jsonPath("$.results[0].reactionTypes[" + i + "]").value(types[i]));
        }
    }

    private void reactComment(LoginResult user, String commentId, String type, int count, String... types)
            throws Exception {
        var result = reactToCommentViaBatch(user, commentId, type)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].reactionCount").value(count))
                .andExpect(jsonPath("$.results[0].reactionTypes.length()").value(types.length));
        for (int i = 0; i < types.length; i++) {
            result.andExpect(jsonPath("$.results[0].reactionTypes[" + i + "]").value(types[i]));
        }
    }

    private String extractPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }
}
