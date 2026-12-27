package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

        reactToPostViaBatch(other, postId, "\uD83D\uDE02")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].type").value("\uD83D\uDE02"))
                .andExpect(jsonPath("$.results[0].reactionCount").value(1));

        MvcResult comment = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Primeiro!\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentId = extractPublicId(comment);

        reactToCommentViaBatch(author, commentId, "\uD83D\uDE02")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].type").value("\uD83D\uDE02"));
    }

    private String extractPublicId(MvcResult result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }
}
