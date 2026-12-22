package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.domain.User;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Regressão do N+1 de autor no feed: uma página de 20 posts de 20 autores
 * distintos não pode custar uma query por autor. O teto inclui as 2 queries
 * de autenticação (usuário + roles) além das ~5 do feed em si (página,
 * count, categorias/autores em lote e reactedByMe).
 */
class FeedAuthorQueryCountIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PostRepository postRepository;

    @Test
    void feedComVinteAutoresNaoFazQueryPorAutor() throws Exception {
        LoginResult viewer = registerConfirmAndLogin("feedviewer", "feedviewer@example.com");

        List<User> authors = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            User author = new User();
            author.setUsername("feedauthor" + i);
            author.setEmail("feedauthor" + i + "@example.com");
            author.setFullName("Feed Author " + i);
            author.setPassword("encoded-password");
            author.setGender(Gender.FEMALE);
            author.setIsEmailEnabled(true);
            author.setCreatedAt(LocalDateTime.now());
            authors.add(author);
        }
        userRepository.saveAllAndFlush(authors);

        List<Post> posts = new ArrayList<>();
        for (int i = 0; i < authors.size(); i++) {
            Post post = new Post();
            post.setTitle("Post " + i);
            post.setContent("Conteudo " + i);
            post.setAuthor(authors.get(i));
            post.setCreatedAt(LocalDateTime.now().plusMinutes(i));
            posts.add(post);
        }
        postRepository.saveAllAndFlush(posts);
        entityManager.clear();

        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        try {
            mockMvc.perform(get("/posts")
                            .param("size", "20")
                            .param("sort", "createdAt,desc")
                            .cookie(viewer.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content.length()").value(20))
                    .andExpect(jsonPath("$.content[0].author.username").value("feedauthor19"))
                    .andExpect(jsonPath("$.content[0].author.fullName").value("Feed Author 19"))
                    .andExpect(jsonPath("$.content[19].author.username").value("feedauthor0"));
            long queries = statistics.getPrepareStatementCount();
            System.out.println("FEED_QUERIES_20_POSTS_20_AUTHORS=" + queries);
            assertThat(queries).isLessThanOrEqualTo(8);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
