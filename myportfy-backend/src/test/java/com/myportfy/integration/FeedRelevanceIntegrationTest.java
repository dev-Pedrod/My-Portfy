package com.myportfy.integration;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Relevância (#261): score sobre contadores desnormalizados com
 * decaimento por idade, janela de 30 dias e cursor com asOf fixo.
 * Padrão continua mais recentes.
 */
class FeedRelevanceIntegrationTest extends IntegrationTestSupport {

    @Autowired private PostRepository postRepository;

    private LoginResult author;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("relevancia", "relevancia@example.com");
    }

    private Post post(String title, LocalDateTime createdAt,
                      int reactions, int comments) {
        Post post = new Post();
        post.setTitle(title);
        post.setContent("Conteúdo " + title);
        post.setAuthor(userRepository.findByUsernameIgnoreCase("relevancia"));
        post.setCreatedAt(createdAt);
        post.setReactionCount(reactions);
        post.setCommentCount(comments);
        return postRepository.saveAndFlush(post);
    }

    @Test
    void relevanciaOrdenaPorScoreComDecaimentoEJanela() throws Exception {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        // Novo sem engajamento aparece (base 1 do score).
        post("Novo sem engajamento", now.minusMinutes(5), 0, 0);
        // Recente com engajamento lidera.
        post("Recente engajado", now.minusHours(1), 20, 10);
        // Viral antigo decai abaixo do recente engajado.
        post("Viral antigo", now.minusDays(20), 500, 200);
        // Fora da janela de 30 dias não entra em relevância.
        post("Fora da janela", now.minusDays(40), 1000, 1000);

        mockMvc.perform(get("/posts").param("sort", "relevant")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Recente engajado"))
                .andExpect(jsonPath("$.content[1].title")
                        .value("Novo sem engajamento"))
                .andExpect(jsonPath("$.content[2].title")
                        .value("Viral antigo"))
                .andExpect(content().string(
                        not(containsString("Fora da janela"))));

        // Padrão é mais recentes, incluindo o antigo.
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Novo sem engajamento"))
                .andExpect(content().string(containsString("Fora da janela")));

        // Legado createdAt,desc continua valendo como recentes.
        mockMvc.perform(get("/posts").param("sort", "createdAt,desc")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title")
                        .value("Novo sem engajamento"));

        mockMvc.perform(get("/posts").param("sort", "banana")
                        .cookie(author.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_FEED_SORT"));
    }

    @Test
    void cursorDeRelevanciaPaginaSemDuplicar() throws Exception {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        for (int i = 0; i < 5; i++) {
            post("Relevante " + i, now.minusHours(i + 1), 50 - i * 10, 0);
        }
        var first = mockMvc.perform(get("/posts").param("sort", "relevant")
                        .param("size", "2").cookie(author.cookie()))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title").value("Relevante 0"))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(
                first.getResponse().getContentAsString(), "$.nextCursor");
        mockMvc.perform(get("/posts").param("sort", "relevant")
                        .param("size", "2").param("cursor", cursor)
                        .cookie(author.cookie()))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title").value("Relevante 2"))
                .andExpect(content().string(
                        not(containsString("Relevante 0"))));
    }
}
