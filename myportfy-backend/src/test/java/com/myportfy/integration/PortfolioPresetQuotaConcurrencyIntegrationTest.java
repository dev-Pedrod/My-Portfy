package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.portfolio.api.response.PortfolioPresetResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.application.PortfolioPresetService;
import com.myportfy.portfolio.domain.PortfolioPreset;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.infrastructure.PortfolioPresetRepository;
import com.myportfy.shared.domain.InteractionException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cota de presets sob concorrência (#534): a criação trava a linha do
 * usuário antes de contar, então criações concorrentes do mesmo dono
 * param exatamente no teto de 30 — sem o lock, o count-then-act
 * deixava o total passar.
 */
class PortfolioPresetQuotaConcurrencyIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private PortfolioPresetService presetService;

    @Autowired
    private PortfolioPresetRepository presets;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void criacoesConcorrentesParamNoTetoDePresets() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setUsername("dono-preset-" + suffix);
        user.setFullName("Dono Preset");
        user.setEmail("dono-preset-" + suffix + "@example.com");
        user.setPassword("hash");
        user.setIsEmailEnabled(true);
        user = userRepository.saveAndFlush(user);
        Long userId = user.getId();
        for (int i = 0; i < 29; i++) {
            presets.saveAndFlush(new PortfolioPreset(user, "preset-" + i, "{}"));
        }
        try {
            List<String> results = runConcurrently(user, 4);
            assertThat(results.stream().filter("ok"::equals).count()).isEqualTo(1);
            assertThat(results.stream().filter("refused"::equals).count()).isEqualTo(3);
            assertThat(presets.countByOwnerId(userId)).isEqualTo(30);
        } finally {
            presets.deleteAll(presets.findByOwnerIdOrderByNameAsc(userId));
            userRepository.deleteById(userId);
        }
    }

    private List<String> runConcurrently(User user, int threads) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<String>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            int index = i;
            futures.add(pool.submit(() -> {
                SecurityContextHolder.getContext()
                        .setAuthentication(new UsernamePasswordAuthenticationToken(
                                new UserPrincipal(user.getId(), user.getUsername(), Set.of(Role.USER)),
                                null,
                                List.of()));
                ready.countDown();
                try {
                    go.await();
                    presetService.create(dto("concorrente-" + index));
                    return "ok";
                } catch (InteractionException e) {
                    return "refused";
                } finally {
                    SecurityContextHolder.clearContext();
                }
            }));
        }
        ready.await();
        go.countDown();
        List<String> results = new ArrayList<>();
        for (Future<String> future : futures) {
            results.add(future.get());
        }
        pool.shutdown();
        return results;
    }

    private PortfolioPresetResponse dto(String name) {
        PortfolioSectionResponse section = new PortfolioSectionResponse();
        section.setType(SectionType.CUSTOM);
        section.setTitle("Montagem");
        section.setVisible(true);
        section.setItems(List.of());
        return new PortfolioPresetResponse(null, name, section);
    }
}
