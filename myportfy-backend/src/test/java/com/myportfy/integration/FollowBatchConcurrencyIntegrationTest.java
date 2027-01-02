package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.social.api.request.FollowBatchRequest;
import com.myportfy.social.api.response.FollowBatchResponse;
import com.myportfy.social.application.ApplyFollowBatch;
import com.myportfy.social.infrastructure.FollowBatchRepository;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Corrida do lote de seguir (#1222): dois lotes concorrentes da mesma
 * conta sobre o mesmo alvo, com desejos opostos, têm que convergir
 * para o desejo de {@code at} mais novo. Sem a trava dos alvos antes
 * da foto do estado, os dois passes liam o mesmo estado antigo: o
 * desseguir respondia "não seguindo" sem deletar nada e o seguir
 * inseria depois, deixando a relação criada contra o desejo mais
 * novo. Fora de transação de teste de propósito: cada thread precisa
 * da própria transação de verdade.
 */
class FollowBatchConcurrencyIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ApplyFollowBatch applyFollowBatch;

    @Autowired
    private FollowBatchRepository followBatchRepository;

    @Autowired
    private NotificationRepository notificationRepository;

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

    private Callable<FollowBatchResponse> batchAs(
            User follower, FollowBatchRequest request, CountDownLatch ready, CountDownLatch go) {
        return () -> {
            SecurityContextHolder.getContext()
                    .setAuthentication(new UsernamePasswordAuthenticationToken(
                            new UserPrincipal(follower.getId(), follower.getUsername(), Set.of(Role.USER)),
                            null,
                            List.of()));
            ready.countDown();
            go.await(10, TimeUnit.SECONDS);
            try {
                return applyFollowBatch.apply(request);
            } finally {
                SecurityContextHolder.clearContext();
            }
        };
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void lotesConcorrentesConvergemParaODesejoMaisNovo() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User follower = createConfirmedUser("corrida-seguidor-" + suffix);
        User target = createConfirmedUser("corrida-alvo-" + suffix);
        try {
            long base = System.currentTimeMillis();
            FollowBatchRequest seguir =
                    new FollowBatchRequest(List.of(new FollowBatchRequest.Item(target.getPublicId(), true, base)));
            FollowBatchRequest desseguir = new FollowBatchRequest(
                    List.of(new FollowBatchRequest.Item(target.getPublicId(), false, base + 60_000)));

            ExecutorService pool = Executors.newFixedThreadPool(2);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch go = new CountDownLatch(1);
            try {
                Future<FollowBatchResponse> first = pool.submit(batchAs(follower, seguir, ready, go));
                Future<FollowBatchResponse> second = pool.submit(batchAs(follower, desseguir, ready, go));
                assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                first.get(60, TimeUnit.SECONDS);
                FollowBatchResponse unfollowResponse = second.get(60, TimeUnit.SECONDS);

                // O desejo mais novo é o desseguir: o estado final tem
                // que ser "não seguindo", e a resposta do desseguir
                // tem que fechar com esse estado.
                assertThat(followBatchRepository.followingAmong(follower.getId(), List.of(target.getId())))
                        .isEmpty();
                FollowBatchResponse.Item item = unfollowResponse.results().get(0);
                assertThat(item.status()).isEqualTo(FollowBatchResponse.APPLIED);
                assertThat(item.following()).isFalse();
            } finally {
                pool.shutdownNow();
            }
        } finally {
            // Fora da transação de teste, o que esta classe grava fica
            // commitado: limpa relação, carimbos, notificações e contas.
            jdbcTemplate.update(
                    "delete from user_follow where follower_id = ? or following_id = ?",
                    follower.getId(),
                    target.getId());
            jdbcTemplate.update("delete from follow_stamp where follower_id = ?", follower.getId());
            notificationRepository.deleteAll(notificationRepository.findAll().stream()
                    .filter(n -> n.getRecipient().getId().equals(target.getId()))
                    .toList());
            userRepository.deleteById(follower.getId());
            userRepository.deleteById(target.getId());
        }
    }
}
