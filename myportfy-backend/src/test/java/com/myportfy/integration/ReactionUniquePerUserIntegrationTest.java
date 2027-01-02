package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionEmoji;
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

        reactToPostViaBatch(other, postPublicId, "\u26A1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1));
        reactToPostViaBatch(other, postPublicId, "\u2764\uFE0F")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionCount").value(1))
                .andExpect(jsonPath("$.results[0].type").value("\u2764\uFE0F"));

        // Direto no banco: segunda linha do mesmo usuario, mesmo com
        // outro tipo, viola a unique (post_id, user_id).
        Post post = postRepository
                .findByPublicId(java.util.UUID.fromString(postPublicId))
                .orElseThrow();
        User user = userRepository.findByUsernameIgnoreCase("unique-outro");
        assertThrows(
                DataIntegrityViolationException.class,
                () -> reactionRepository.saveAndFlush(new PostReaction(post, user, new ReactionEmoji("\uD83D\uDC4F"))));
    }
}
