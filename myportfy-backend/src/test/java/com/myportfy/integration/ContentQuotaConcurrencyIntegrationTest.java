package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.content.application.PublishPost;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.request.CommentRequest;
import com.myportfy.engagement.application.PostCommentService;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cotas de conteúdo sob concorrência: autor a 1 do teto dispara N
 * criações simultâneas e exatamente 1 sucede; as demais recebem
 * 429 CONTENT_QUOTA_EXCEEDED. Sem o lock na linha do autor, as
 * transações liam a mesma contagem abaixo do teto e todas inseriam.
 * Fora de transação de teste de propósito: cada thread precisa da
 * própria transação de verdade.
 */
@TestPropertySource(properties = {"content-quota.posts-per-day=2", "content-quota.comments-per-minute=2"})
class ContentQuotaConcurrencyIntegrationTest extends IntegrationTestSupport {

    private static final int THREADS = 8;

    @Autowired
    private PublishPost postService;

    @Autowired
    private PostCommentService commentService;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostCommentRepository commentRepository;

    private User createConfirmedUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        return userRepository.saveAndFlush(user);
    }

    private Post seedPost(User author) {
        Post post = new Post();
        post.setTitle("Seed");
        post.setContent("Conteudo seed");
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        return postRepository.saveAndFlush(post);
    }

    /** Roda a ação em N threads liberadas juntas; conta sucessos e recusas de cota. */
    private long[] runConcurrently(User author, Callable<Void> action) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        CountDownLatch ready = new CountDownLatch(THREADS);
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<String>> futures = new java.util.ArrayList<>();
            for (int i = 0; i < THREADS; i++) {
                futures.add(pool.submit(() -> {
                    SecurityContextHolder.getContext()
                            .setAuthentication(new UsernamePasswordAuthenticationToken(
                                    new UserPrincipal(author.getId(), author.getUsername(), Set.of(Role.USER)),
                                    null,
                                    List.of()));
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    try {
                        action.call();
                        return "ok";
                    } catch (ContentQuotaExceededException e) {
                        return "quota";
                    } finally {
                        SecurityContextHolder.clearContext();
                    }
                }));
            }
            assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
            go.countDown();
            long ok = 0;
            long quota = 0;
            for (Future<String> future : futures) {
                String result = future.get(60, TimeUnit.SECONDS);
                if ("ok".equals(result)) ok++;
                else quota++;
            }
            return new long[] {ok, quota};
        } finally {
            pool.shutdownNow();
        }
    }

    // Regressão da #241 — coberto por este teste (auditoria #734).
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void postsConcorrentesNaoFuramCotaDiaria() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = createConfirmedUser("quota-post-" + suffix);
        try {
            seedPost(author); // 1 de 2: resta exatamente 1 vaga
            long[] result = runConcurrently(author, () -> {
                Post post = new Post();
                post.setTitle("Concorrente");
                post.setContent("Conteudo concorrente");
                postService.create(post, Set.of());
                return null;
            });
            assertThat(result[0]).isEqualTo(1);
            assertThat(result[1]).isEqualTo(THREADS - 1);
            assertThat(postRepository.countByAuthorIdAndCreatedAtAfter(
                            author.getId(), LocalDateTime.now().minusDays(1)))
                    .isEqualTo(2);
        } finally {
            postRepository.deleteAll(postRepository.findAll().stream()
                    .filter(p -> p.getAuthor().getId().equals(author.getId()))
                    .toList());
            userRepository.deleteById(author.getId());
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void comentariosConcorrentesNaoFuramCotaPorMinuto() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = createConfirmedUser("quota-comment-" + suffix);
        Post post = seedPost(author);
        try {
            PostComment seed = new PostComment();
            seed.setPost(post);
            seed.setAuthor(author);
            seed.setContent("Seed");
            seed.setDepth(0);
            seed.setPath("000000000001");
            seed.setCreatedAt(Instant.now());
            commentRepository.saveAndFlush(seed); // 1 de 2 no minuto

            long[] result = runConcurrently(author, () -> {
                commentService.create(post.getId(), new CommentRequest("Concorrente", null, null));
                return null;
            });
            assertThat(result[0]).isEqualTo(1);
            assertThat(result[1]).isEqualTo(THREADS - 1);
            assertThat(commentRepository.countByAuthorIdAndCreatedAtAfter(
                            author.getId(), Instant.now().minusSeconds(60)))
                    .isEqualTo(2);
        } finally {
            commentRepository.deleteAll(commentRepository.findAll().stream()
                    .filter(c -> c.getAuthor().getId().equals(author.getId()))
                    .toList());
            postRepository.deleteById(post.getId());
            userRepository.deleteById(author.getId());
        }
    }
}
