package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Uma reacao por usuario no post, independente do tipo: trocar o
 * tipo substitui (contador nao dobra) e a unique do banco nao
 * inclui mais o type.
 */
class ReactionUniquePerUserIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostReactionRepository reactionRepository;

    // Regressão da #169 — coberto por este teste (auditoria #734).
    @Test
    void trocarTipoNaoDobraContadorEUuniqueSemType() throws Exception {
        LoginResult author = registerConfirmAndLogin("unique-autora", "unique-autora@example.com");
        LoginResult other = registerConfirmAndLogin("unique-outro", "unique-outro@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postPublicId = created.getResponse().getContentAsString();

        mockMvc.perform(put("/posts/" + postPublicId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIGHTNING\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1));
        mockMvc.perform(put("/posts/" + postPublicId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.type").value("LIKE"));

        // Direto no banco: segunda linha do mesmo usuario, mesmo com
        // outro tipo, viola a unique (post_id, user_id).
        Post post = postRepository
                .findByPublicId(java.util.UUID.fromString(postPublicId))
                .orElseThrow();
        User user = userRepository.findByUsernameIgnoreCase("unique-outro");
        assertThrows(
                DataIntegrityViolationException.class,
                () -> reactionRepository.saveAndFlush(new PostReaction(post, user, ReactionType.CLAP)));
    }
}
