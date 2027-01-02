package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.notification.application.NotificationListener;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.social.domain.UserFollowedEvent;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Agrupamento de notificações (#1222): o conjunto de atores do grupo
 * decide o actorCount (A, B, A soma 2), o follow só agrupa dentro da
 * janela de 24h e a criação do grupo é serializada por destinatário
 * (dois eventos simultâneos geram uma notificação só). Os eventos
 * são entregues direto ao listener, fora de transação de teste:
 * cada chamada precisa da própria transação de verdade.
 */
class NotificationGroupingIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationListener listener;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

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
        post.setTitle("Seed do agrupamento");
        post.setContent("Conteudo seed");
        post.setAuthor(author);
        post.setCreatedAt(LocalDateTime.now());
        return postRepository.saveAndFlush(post);
    }

    private List<Notification> unreadOf(long recipientId, NotificationType type) {
        return notificationRepository.findAll().stream()
                .filter(n ->
                        n.getRecipient().getId().equals(recipientId) && n.getType() == type && n.getReadAt() == null)
                .toList();
    }

    private void cleanup(User author, User actorA, User actorB, Post post) {
        notificationRepository.deleteAll(notificationRepository.findAll().stream()
                .filter(n -> n.getRecipient().getId().equals(author.getId()))
                .toList());
        if (post != null) postRepository.deleteById(post.getId());
        userRepository.deleteById(actorA.getId());
        if (actorB != null) userRepository.deleteById(actorB.getId());
        userRepository.deleteById(author.getId());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void mesmoAtorRepetindoNoGrupoNaoSomaDeNovo() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = createConfirmedUser("grupo-autor-" + suffix);
        User actorA = createConfirmedUser("grupo-atora-" + suffix);
        User actorB = createConfirmedUser("grupo-atorb-" + suffix);
        Post post = seedPost(author);
        try {
            listener.onReacted(new PostReactedEvent(post.getId(), actorA.getId(), author.getId(), "❤️", Instant.now()));
            listener.onReacted(new PostReactedEvent(post.getId(), actorB.getId(), author.getId(), "❤️", Instant.now()));
            listener.onReacted(new PostReactedEvent(post.getId(), actorA.getId(), author.getId(), "❤️", Instant.now()));

            List<Notification> unread = unreadOf(author.getId(), NotificationType.POST_REACTION);
            assertThat(unread).hasSize(1);
            assertThat(unread.get(0).getActorCount()).isEqualTo(2);
        } finally {
            cleanup(author, actorA, actorB, post);
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void followForaDaJanelaDe24hNaoAgrupaNaNotificacaoAntiga() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User target = createConfirmedUser("janela-alvo-" + suffix);
        User follower = createConfirmedUser("janela-seguidor-" + suffix);
        try {
            listener.onFollowed(new UserFollowedEvent(follower.getId(), target.getId()));
            assertThat(unreadOf(target.getId(), NotificationType.FOLLOW)).hasSize(1);

            // A notificação envelhece além da janela de agrupamento.
            jdbcTemplate.update(
                    "update notifications set created_at = ? where recipient_id = ?",
                    java.sql.Timestamp.from(Instant.now().minusSeconds(25 * 3600)),
                    target.getId());

            listener.onFollowed(new UserFollowedEvent(follower.getId(), target.getId()));

            List<Notification> unread = unreadOf(target.getId(), NotificationType.FOLLOW);
            assertThat(unread).hasSize(2);
            assertThat(unread).allSatisfy(n -> assertThat(n.getActorCount()).isEqualTo(1));
        } finally {
            cleanup(target, follower, null, null);
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void eventosSimultaneosDoMesmoGrupoGeramUmaNotificacaoSo() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = createConfirmedUser("corrida-autor-" + suffix);
        User actorA = createConfirmedUser("corrida-atora-" + suffix);
        User actorB = createConfirmedUser("corrida-atorb-" + suffix);
        Post post = seedPost(author);
        try {
            ExecutorService pool = Executors.newFixedThreadPool(2);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch go = new CountDownLatch(1);
            try {
                Future<?> first = pool.submit(() -> {
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    listener.onReacted(
                            new PostReactedEvent(post.getId(), actorA.getId(), author.getId(), "❤️", Instant.now()));
                    return null;
                });
                Future<?> second = pool.submit(() -> {
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    listener.onReacted(
                            new PostReactedEvent(post.getId(), actorB.getId(), author.getId(), "❤️", Instant.now()));
                    return null;
                });
                assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                first.get(60, TimeUnit.SECONDS);
                second.get(60, TimeUnit.SECONDS);
            } finally {
                pool.shutdownNow();
            }

            List<Notification> unread = unreadOf(author.getId(), NotificationType.POST_REACTION);
            assertThat(unread).hasSize(1);
            assertThat(unread.get(0).getActorCount()).isEqualTo(2);
        } finally {
            cleanup(author, actorA, actorB, post);
        }
    }
}
