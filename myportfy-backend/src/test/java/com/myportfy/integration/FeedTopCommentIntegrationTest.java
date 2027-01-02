package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Comentário relevante embutido no feed (#644): o `GET /posts` traz
 * `topComment` resolvida em lote dentro do próprio caso de uso;
 * post sem comentário elegível não traz o campo; o endpoint antigo
 * do lote foi aposentado.
 */
class FeedTopCommentIntegrationTest extends IntegrationTestSupport {

    @Test
    void feedTrazComentarioRelevanteEmbutido() throws Exception {
        LoginResult author = registerConfirmAndLogin("autor-top", "autor.top@example.com");
        LoginResult commenter = registerConfirmAndLogin("comentarista", "comentarista@example.com");
        String postId = createPost(author.token(), "Post com prévia");
        String emptyPostId = createPost(author.token(), "Post sem comentário");

        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(commenter.cookie())
                        .header("X-Requested-With", "XMLHttpRequest")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário que vira prévia\"}"))
                .andExpect(status().isCreated());

        String feed = mockMvc.perform(get("/posts").cookie(commenter.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.content[?(@.publicId=='" + postId + "')].topComment.content",
                        Matchers.hasItem("Comentário que vira prévia")))
                .andExpect(jsonPath(
                        "$.content[?(@.publicId=='" + postId + "')].topComment.author.username",
                        Matchers.hasItem("comentarista")))
                .andReturn()
                .getResponse()
                .getContentAsString();

        // O post sem comentário não carrega o campo (NON_NULL).
        org.assertj.core.api.Assertions.assertThat(feed)
                .doesNotContain("\"publicId\":\"" + emptyPostId + "\",\"topComment\"");
        mockMvc.perform(get("/posts/" + emptyPostId).cookie(commenter.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topComment").doesNotExist());
    }

    private String createPost(String token, String title) throws Exception {
        return mockMvc.perform(post("/posts")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"<p>x</p>\",\"categoriesId\":[]}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString()
                .trim();
    }
}
