package com.myportfy.integration;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Relevância (#261): score sobre contadores desnormalizados com
 * decaimento por idade, janela de 30 dias e cursor com asOf fixo.
 * Padrão continua mais recentes.
 */
class FeedRelevanceIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    private LoginResult author;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("relevancia", "relevancia@example.com");
    }

    private Post post(String title, LocalDateTime createdAt, int reactions, int comments) {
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

        mockMvc.perform(get("/posts").param("sort", "relevant").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].title").value("Recente engajado"))
                .andExpect(jsonPath("$.content[1].title").value("Novo sem engajamento"))
                .andExpect(jsonPath("$.content[2].title").value("Viral antigo"))
                .andExpect(content().string(not(containsString("Fora da janela"))));

        // Padrão é mais recentes, incluindo o antigo.
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(jsonPath("$.content[0].title").value("Novo sem engajamento"))
                .andExpect(content().string(containsString("Fora da janela")));

        // Legado createdAt,desc continua valendo como recentes.
        mockMvc.perform(get("/posts").param("sort", "createdAt,desc").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title").value("Novo sem engajamento"));

        mockMvc.perform(get("/posts").param("sort", "banana").cookie(author.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_FEED_SORT"));
    }

    @Test
    void fatorPessoalNaoEnterraQuemInteragiuEIgnoradoAntigoAfunda() throws Exception {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        Post quente = post("Quente da conversa", now.minusHours(11), 0, 8);
        Post frioRecente = post("Frio recente", now.minusHours(12), 0, 0);
        Post frioIgnorado = post("Frio ignorado", now.minusHours(12), 0, 0);
        // Profundidade direto no contador desnormalizado (a escada
        // gesto a gesto é coberta por PostViewsIntegrationTest).
        setEngagement(quente, 18);
        setEngagement(frioRecente, 3);
        setEngagement(frioIgnorado, 3);
        entityManager.flush();
        entityManager.clear();

        var leitora = registerConfirmAndLogin("leitora731", "leitora731@example.com");
        // A leitora viu os três posts (impressão cria a linha dela).
        impressions(leitora, quente, frioRecente, frioIgnorado);
        // No quente ela comentou: interagiu, faz parte da conversa.
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(
                                "/posts/" + quente.getPublicId() + "/comments")
                        .cookie(leitora.cookie())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Estou nessa conversa\"}"))
                .andExpect(status().isCreated());
        // No ignorado, a primeira vista dela foi há 72h: ele teve a
        // chance dele e ela seguiu sem interagir.
        entityManager
                .createNativeQuery("update post_view set viewed_at = :when"
                        + " where post_id = :post and user_id = (select id from _user where username = 'leitora731')")
                .setParameter("when", java.sql.Timestamp.valueOf(now.minusHours(72)))
                .setParameter("post", frioIgnorado.getId())
                .executeUpdate();

        // #731: o quente (maior engajamento, leitora interagiu ×0.8)
        // lidera; o frio recém-visto (×0.5) fica acima do ignorado
        // antigo (×0.25). Na calibragem antiga (interagiu ×0.1) o
        // quente cairia para último.
        mockMvc.perform(get("/posts").param("sort", "relevant").cookie(leitora.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].title").value("Quente da conversa"))
                .andExpect(jsonPath("$.content[1].title").value("Frio recente"))
                .andExpect(jsonPath("$.content[2].title").value("Frio ignorado"));
    }

    private void setEngagement(Post post, int value) {
        entityManager
                .createNativeQuery("update _post set engagement_score = :value where id = :id")
                .setParameter("value", value)
                .setParameter("id", post.getId())
                .executeUpdate();
    }

    private void impressions(LoginResult who, Post... posts) throws Exception {
        StringBuilder body = new StringBuilder("{\"postIds\":[");
        for (int i = 0; i < posts.length; i++) {
            if (i > 0) body.append(',');
            body.append('"').append(posts[i].getPublicId()).append('"');
        }
        body.append("]}");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/posts/impressions")
                        .cookie(who.cookie())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isNoContent());
    }

    @Test
    void cursorDeRelevanciaPaginaSemDuplicar() throws Exception {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        for (int i = 0; i < 5; i++) {
            post("Relevante " + i, now.minusHours(i + 1), 50 - i * 10, 0);
        }
        var first = mockMvc.perform(get("/posts")
                        .param("sort", "relevant")
                        .param("size", "2")
                        .cookie(author.cookie()))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title").value("Relevante 0"))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.nextCursor");
        mockMvc.perform(get("/posts")
                        .param("sort", "relevant")
                        .param("size", "2")
                        .param("cursor", cursor)
                        .cookie(author.cookie()))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title").value("Relevante 2"))
                .andExpect(content().string(not(containsString("Relevante 0"))));
    }
}
