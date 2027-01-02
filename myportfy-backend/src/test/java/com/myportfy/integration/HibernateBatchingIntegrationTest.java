package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Batching do Hibernate (#666): com `jdbc.batch_size=30` +
 * `order_updates`, N updates da mesma entidade num flush só viram
 * um lote JDBC (1 statement preparado), não N roundtrips. Sem a
 * configuração, este teste contaria 1 prepare por update.
 */
class HibernateBatchingIntegrationTest extends IntegrationTestSupport {

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private UserRepository userRepository;

    @Test
    void updatesRepetidosDaMesmaEntidadeAgrupamEmLote() {
        User author = new User();
        author.setUsername("autor-batch");
        author.setEmail("autor.batch@example.com");
        author.setFullName("Autor Batch");
        author.setPassword("encoded-password");
        author.setGender(Gender.MALE);
        author.setIsEmailEnabled(true);
        author.setCreatedAt(LocalDateTime.now());
        userRepository.saveAndFlush(author);

        List<Post> posts = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            Post post = new Post();
            post.setAuthor(author);
            post.setTitle("Post batch " + i);
            post.setContent("Conteúdo do post batch " + i);
            post.setCreatedAt(LocalDateTime.now().minusMinutes(10L - i));
            posts.add(post);
        }
        // IDENTITY: os inserts são imediatos (não agrupam — é o
        // desenho); o que se mede aqui é o flush dos updates.
        postRepository.saveAllAndFlush(posts);
        entityManager.clear();

        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        try {
            List<Post> loaded =
                    postRepository.findAllById(posts.stream().map(Post::getId).toList());
            loaded.forEach(post -> post.setTitle(post.getTitle() + " (editado)"));
            entityManager.flush();
            // 10 updates: 1 select do findAllById + 1 prepare do
            // update executado como lote único. Sem batching seriam
            // 10 prepares de update (total 11).
            assertThat(statistics.getPrepareStatementCount())
                    .as("updates da mesma entidade devem agrupar num lote só")
                    .isLessThanOrEqualTo(3);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
