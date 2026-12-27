package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.request.ReactionBatchRequest;
import com.myportfy.engagement.application.ApplyReactionBatch;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Corrida do lote de reações (#815): dois lotes concorrentes da mesma
 * conta sobre o mesmo post, com o mesmo estado desejado, gravam UMA
 * linha de reação e o contador fecha em 1. Sem as travas dos alvos
 * antes do snapshot, os dois passes liam o mesmo estado vazio,
 * calculavam o mesmo diff e o contador somava duas vezes. Fora de
 * transação de teste de propósito: cada thread precisa da própria
 * transação de verdade.
 */
class ReactionBatchConcurrencyIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ApplyReactionBatch applyReactionBatch;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostReactionRepository postReactionRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    private User createConfirmedUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode("senha-teste-123"));
        user.setIsEmailEnabled(true);
        return userRepository.saveAndFlush(user);
    }

    private Post seedPost(User author) {
        Post post = new Post();
        post.setTitle("Seed da corrida");
        post.setContent("Conteudo seed");
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        return postRepository.saveAndFlush(post);
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void lotesConcorrentesDaMesmaContaNaoInflamContador() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = createConfirmedUser("corrida-autor-" + suffix);
        User reactor = createConfirmedUser("corrida-reator-" + suffix);
        Post post = seedPost(author);
        try {
            long at = System.currentTimeMillis();
            ReactionBatchRequest request = new ReactionBatchRequest(
                    List.of(new ReactionBatchRequest.Item("POST", post.getPublicId(), "\u2764\uFE0F", at)));

            ExecutorService pool = Executors.newFixedThreadPool(2);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch go = new CountDownLatch(1);
            try {
                java.util.concurrent.Callable<Void> batch = () -> {
                    SecurityContextHolder.getContext()
                            .setAuthentication(new UsernamePasswordAuthenticationToken(
                                    new UserPrincipal(reactor.getId(), reactor.getUsername(), Set.of(Role.USER)),
                                    null,
                                    List.of()));
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    try {
                        applyReactionBatch.apply(request);
                        return null;
                    } finally {
                        SecurityContextHolder.clearContext();
                    }
                };
                Future<Void> first = pool.submit(batch);
                Future<Void> second = pool.submit(batch);
                assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                first.get(60, TimeUnit.SECONDS);
                second.get(60, TimeUnit.SECONDS);
            } finally {
                pool.shutdownNow();
            }

            // A unicidade (post, usuário) garante no máximo 1 linha; o que a
            // corrida quebrava era o contador — ele tem que fechar com a linha.
            assertThat(postReactionRepository.findByPostIdAndUserId(post.getId(), reactor.getId()))
                    .isPresent();
            assertThat(postRepository.findById(post.getId()).orElseThrow().getReactionCount())
                    .isEqualTo(1);
        } finally {
            // Fora da transação de teste, o que esta classe grava fica
            // commitado e vaza para as outras suítes (o feed relevante
            // enxergou este post no CI): limpa reação, post e usuários.
            notificationRepository.deleteAll(notificationRepository.findAll().stream()
                    .filter(n -> n.getPost() != null && n.getPost().getId().equals(post.getId()))
                    .toList());
            postReactionRepository
                    .findByPostIdAndUserId(post.getId(), reactor.getId())
                    .ifPresent(postReactionRepository::delete);
            postRepository.deleteById(post.getId());
            userRepository.deleteById(reactor.getId());
            userRepository.deleteById(author.getId());
        }
    }
}
