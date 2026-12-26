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

    private static final String MISSING_ID = "00000000-0000-0000-0000-000000000000";

    @Autowired
    private PostRepository postRepository;

    private LoginResult author;
    private LoginResult reader;
    private String postId;
    private String commentId;

    @BeforeEach
    void seed() throws Exception {
        author = registerConfirmAndLogin("autoraculo", "autoraculo@test.com");
        reader = registerConfirmAndLogin("leitoraculo", "leitoraculo@test.com");
        postId = createPost();
        commentId = comment(postId, "raiz");
    }

    private String createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String comment(String post, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts/" + post + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private void hidePost() {
        Post post =
                postRepository.findByPublicId(java.util.UUID.fromString(postId)).orElseThrow();
        post.setHiddenAt(Instant.now());
        postRepository.saveAndFlush(post);
        entityManager.clear();
    }

    private MockHttpServletRequestBuilder replies(Object post, Object comment, LoginResult who) {
        MockHttpServletRequestBuilder request = get("/posts/" + post + "/comments/" + comment + "/replies");
        return who == null ? request : request.cookie(who.cookie());
    }

    @Test
    void respostasDeComentarioExistenteRespondem200() throws Exception {
        mockMvc.perform(replies(postId, commentId, reader)).andExpect(status().isOk());
        // Anônimo nem lê desde a #598.
        mockMvc.perform(replies(postId, commentId, null)).andExpect(status().isUnauthorized());
    }

    // Regressão da #377 — coberto por este teste (auditoria #734).
    @Test
    void postInexistenteRespondePostNotFound() throws Exception {
        mockMvc.perform(replies(MISSING_ID, commentId, reader))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
    }

    @Test
    void postOcultadoRespondePostNotFoundParaTerceiroEAnonimoNaoLe() throws Exception {
        hidePost();
        mockMvc.perform(replies(postId, MISSING_ID, null)).andExpect(status().isUnauthorized());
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
