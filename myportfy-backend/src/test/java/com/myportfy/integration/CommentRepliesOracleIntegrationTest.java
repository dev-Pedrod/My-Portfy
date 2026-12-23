package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * GET /posts/{postId}/comments/{commentId}/replies não pode virar
 * oráculo de existência: post inexistente, post ocultado pela
 * moderação e post de autor com bloqueio bilateral respondem o mesmo
 * 404 POST_NOT_FOUND. O COMMENT_NOT_FOUND fica só para post visível
 * sem aquele comentário.
 */
class CommentRepliesOracleIntegrationTest extends IntegrationTestSupport {

    private static final long MISSING_ID = 999_999L;

    @Autowired
    private PostRepository postRepository;

    private LoginResult author;
    private LoginResult reader;
    private long postId;
    private long commentId;

    @BeforeEach
    void seed() throws Exception {
        author = registerConfirmAndLogin("autoraculo", "autoraculo@test.com");
        reader = registerConfirmAndLogin("leitoraculo", "leitoraculo@test.com");
        postId = createPost();
        commentId = comment(postId, "raiz");
    }

    private long createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return Long.parseLong(result.getResponse().getContentAsString());
    }

    private long comment(long post, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts/" + post + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        int start = json.indexOf("\"id\":") + 5;
        return Long.parseLong(json.substring(start, json.indexOf(',', start)).trim());
    }

    private void hidePost() {
        Post post = postRepository.findById(postId).orElseThrow();
        post.setHiddenAt(Instant.now());
        postRepository.saveAndFlush(post);
        entityManager.clear();
    }

    private MockHttpServletRequestBuilder replies(long post, long comment, LoginResult who) {
        MockHttpServletRequestBuilder request = get("/posts/" + post + "/comments/" + comment + "/replies");
        return who == null ? request : request.cookie(who.cookie());
    }

    @Test
    void respostasDeComentarioExistenteRespondem200() throws Exception {
        mockMvc.perform(replies(postId, commentId, null)).andExpect(status().isOk());
    }

    @Test
    void postInexistenteRespondePostNotFound() throws Exception {
        mockMvc.perform(replies(MISSING_ID, commentId, null))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
    }

    @Test
    void postOcultadoRespondePostNotFoundParaAnonimoETerceiro() throws Exception {
        hidePost();
        mockMvc.perform(replies(postId, MISSING_ID, null))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
        mockMvc.perform(replies(postId, MISSING_ID, reader))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
    }

    @Test
    void bloqueioBilateralRespondePostNotFound() throws Exception {
        mockMvc.perform(put("/users/leitoraculo/block").cookie(author.cookie())).andExpect(status().isOk());
        mockMvc.perform(replies(postId, MISSING_ID, reader))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
    }

    @Test
    void postVisivelSemOComentarioRespondeCommentNotFound() throws Exception {
        mockMvc.perform(replies(postId, MISSING_ID, reader))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("COMMENT_NOT_FOUND"));
    }
}
