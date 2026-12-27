package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * O item aplicado do lote de reações traz o resumo agrupado após a
 * mutação (reactionSummary: emoji + contagem, contagem desc), para a
 * pilha do front não manter o grupo removido ou trocado (#429).
 * Desde a #789 o lote é o único caminho de escrita de reação; desde
 * a #855 o resumo agrupa pelo próprio emoji.
 */
class ReactionSummaryIntegrationTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";
    private static final String PALMAS = "\uD83D\uDC4F";
    private static final String LAMPADA = "\uD83D\uDCA1";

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

        reactPost(ana, postId, PALMAS, 1, PALMAS);
        reactPost(beto, postId, CORACAO, 2, CORACAO, PALMAS);

        // Ana remove: o grupo das palmas era só dela, some do resumo;
        // o coração do Beto fica, com a contagem dele.
        reactToPostViaBatch(ana, postId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].reactionSummary.length()").value(1))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].emoji").value(CORACAO))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].count").value(1));

        reactPost(ana, postId, CORACAO, 2, CORACAO);
        // Ana troca o coração pela lâmpada: o coração continua (é do
        // Beto) e a lâmpada entra; os dois grupos têm 1, o desempate
        // é o emoji.
        reactPost(ana, postId, LAMPADA, 2, CORACAO, LAMPADA);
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

        reactComment(ana, commentId, PALMAS, 1, PALMAS);
        reactComment(beto, commentId, CORACAO, 2, CORACAO, PALMAS);

        reactToCommentViaBatch(ana, commentId, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].reactionSummary.length()").value(1))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].emoji").value(CORACAO))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].count").value(1));

        reactComment(ana, commentId, CORACAO, 2, CORACAO);
        reactComment(ana, commentId, LAMPADA, 2, CORACAO, LAMPADA);
    }

    private void reactPost(LoginResult user, String postId, String emoji, int count, String... groups)
            throws Exception {
        var result = reactToPostViaBatch(user, postId, emoji)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].reactionCount").value(count))
                .andExpect(jsonPath("$.results[0].reactionSummary.length()").value(groups.length));
        for (int i = 0; i < groups.length; i++) {
            result.andExpect(
                    jsonPath("$.results[0].reactionSummary[" + i + "].emoji").value(groups[i]));
        }
    }

    private void reactComment(LoginResult user, String commentId, String emoji, int count, String... groups)
            throws Exception {
        var result = reactToCommentViaBatch(user, commentId, emoji)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].reactionCount").value(count))
                .andExpect(jsonPath("$.results[0].reactionSummary.length()").value(groups.length));
        for (int i = 0; i < groups.length; i++) {
            result.andExpect(
                    jsonPath("$.results[0].reactionSummary[" + i + "].emoji").value(groups[i]));
        }
    }

    private String extractPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }
}
