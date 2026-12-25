package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * A reação FUNNY (#372) precisa ser aceita pelos CHECK constraints de
 * post_reactions e comment_reactions (migration V38); sem ela, reagir
 * Engraçado em post ou comentário retornava 500.
 */
class FunnyReactionIntegrationTest extends IntegrationTestSupport {

    // Regressão da #428 — coberto por este teste (auditoria #734).
    @Test
    void reagirEngracadoEmPostEComentario() throws Exception {
        LoginResult author = registerConfirmAndLogin("funny-autora", "funny-autora@example.com");
        LoginResult other = registerConfirmAndLogin("funny-outro", "funny-outro@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"FUNNY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("FUNNY"))
                .andExpect(jsonPath("$.reactionCount").value(1));

        MvcResult comment = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Primeiro!\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentId = extractPublicId(comment);

        mockMvc.perform(put("/posts/" + postId + "/comments/" + commentId + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"FUNNY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("FUNNY"));
    }

    private String extractPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }
}
