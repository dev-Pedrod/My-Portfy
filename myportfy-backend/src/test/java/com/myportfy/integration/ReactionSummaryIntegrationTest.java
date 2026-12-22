package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * A resposta de reagir/desreagir traz os tipos presentes após a mutação
 * (reactionTypes), para o resumo de emojis do front não manter o tipo
 * removido ou trocado (#429).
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
        long postId = Long.parseLong(created.getResponse().getContentAsString());

        reactPost(ana, postId, "CLAP", 1, "CLAP");
        reactPost(beto, postId, "LIKE", 2, "LIKE", "CLAP");

        // Ana remove: CLAP era só dela, some do resumo; LIKE do Beto fica.
        mockMvc.perform(delete("/posts/" + postId + "/reactions/me").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.reactionTypes.length()").value(1))
                .andExpect(jsonPath("$.reactionTypes[0]").value("LIKE"));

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
        long postId = Long.parseLong(created.getResponse().getContentAsString());

        MvcResult comment = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(beto.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        long commentId = extractId(comment);

        reactComment(ana, postId, commentId, "CLAP", 1, "CLAP");
        reactComment(beto, postId, commentId, "LIKE", 2, "LIKE", "CLAP");

        mockMvc.perform(delete("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.reactionTypes.length()").value(1))
                .andExpect(jsonPath("$.reactionTypes[0]").value("LIKE"));

        reactComment(ana, postId, commentId, "LIKE", 2, "LIKE");
        reactComment(ana, postId, commentId, "IDEA", 2, "LIKE", "IDEA");
    }

    private void reactPost(LoginResult user, long postId, String type, int count, String... types) throws Exception {
        var result = mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"" + type + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(count))
                .andExpect(jsonPath("$.reactionTypes.length()").value(types.length));
        for (int i = 0; i < types.length; i++) {
            result.andExpect(jsonPath("$.reactionTypes[" + i + "]").value(types[i]));
        }
    }

    private void reactComment(LoginResult user, long postId, long commentId, String type, int count, String... types)
            throws Exception {
        var result = mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"" + type + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(count))
                .andExpect(jsonPath("$.reactionTypes.length()").value(types.length));
        for (int i = 0; i < types.length; i++) {
            result.andExpect(jsonPath("$.reactionTypes[" + i + "]").value(types[i]));
        }
    }

    private long extractId(MvcResult result) throws Exception {
        String body = result.getResponse().getContentAsString();
        int start = body.indexOf("\"id\":") + 5;
        int end = body.indexOf(',', start);
        return Long.parseLong(body.substring(start, end).trim());
    }
}
