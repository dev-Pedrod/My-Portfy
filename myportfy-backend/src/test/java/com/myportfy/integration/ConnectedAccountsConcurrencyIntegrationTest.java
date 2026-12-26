package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.ConnectedAccounts;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.shared.domain.InteractionException;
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
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Desvínculo concorrente em conta sem senha (#509): com 2 provedores
 * vinculados, dois unlinks simultâneos de provedores distintos não
 * podem remover os dois — o lock pessimista na linha do usuário
 * serializa as chamadas e a segunda enxerga a contagem já reduzida,
 * recebendo LAST_LOGIN_METHOD. Fora de transação de teste: cada
 * thread precisa da própria transação de verdade.
 */
class ConnectedAccountsConcurrencyIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ConnectedAccounts connectedAccounts;

    @Autowired
    private ExternalIdentityRepository identities;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void unlinksConcorrentesPreservamUmVinculoEmContaSemSenha() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setUsername("sem-senha-" + suffix);
        user.setFullName("Usuario Sem Senha");
        user.setEmail("sem-senha-" + suffix + "@example.com");
        user.setPassword(null);
        user.setIsEmailEnabled(true);
        user = userRepository.saveAndFlush(user);
        Long userId = user.getId();
        identities.saveAndFlush(new ExternalIdentity(
                userId, ExternalProvider.FAKE, "fake-" + suffix, user.getEmail(), true, LocalDateTime.now()));
        identities.saveAndFlush(new ExternalIdentity(
                userId, ExternalProvider.GITHUB, "gh-" + suffix, user.getEmail(), true, LocalDateTime.now()));
        try {
            List<String> results = runConcurrently(user);
            assertThat(results.stream().filter("ok"::equals).count()).isEqualTo(1);
            assertThat(results.stream().filter("refused"::equals).count()).isEqualTo(1);
            assertThat(identities.countByUserId(userId)).isEqualTo(1);
        } finally {
            identities.deleteAll(identities.findAllByUserIdOrderByCreatedAtAsc(userId));
            userRepository.deleteById(userId);
        }
    }

    private List<String> runConcurrently(User user) throws Exception {
        ExternalProvider[] providers = {ExternalProvider.FAKE, ExternalProvider.GITHUB};
        ExecutorService pool = Executors.newFixedThreadPool(providers.length);
        CountDownLatch ready = new CountDownLatch(providers.length);
        CountDownLatch go = new CountDownLatch(1);
        try {
            java.util.List<Future<String>> futures = new java.util.ArrayList<>();
            for (ExternalProvider provider : providers) {
                futures.add(pool.submit(() -> {
                    SecurityContextHolder.getContext()
                            .setAuthentication(new UsernamePasswordAuthenticationToken(
                                    new UserPrincipal(user.getId(), user.getUsername(), Set.of(Role.USER)),
                                    null,
                                    List.of()));
                    ready.countDown();
                    go.await(10, TimeUnit.SECONDS);
                    try {
                        connectedAccounts.unlink(provider);
                        return "ok";
                    } catch (InteractionException e) {
                        return "refused";
                    } finally {
                        SecurityContextHolder.clearContext();
                    }
                }));
            }
            assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
            go.countDown();
            java.util.List<String> results = new java.util.ArrayList<>();
            for (Future<String> future : futures) {
                results.add(future.get(60, TimeUnit.SECONDS));
            }
            return results;
        } finally {
            pool.shutdownNow();
        }
    }
}
