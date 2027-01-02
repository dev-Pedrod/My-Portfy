package com.myportfy.platform.application.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class RateLimiterTest {

    private static RateLimitProperties properties(int maxKeys) {
        return new RateLimitProperties(
                2, maxKeys, 5, 20, 5, 20, 30, 120, 30, 60, 20, 10, 4, 120, 120, 60, 60, 60, 120, 20);
    }

    @Test
    void nMaisUmaRequisicaoEhNegadaComRetryAfter() {
        RateLimiter limiter = new RateLimiter(properties(10_000));
        for (int i = 0; i < 5; i++) {
            assertThat(limiter.tryAcquire("login:a:1.2.3.4", 5, Duration.ofMinutes(1))
                            .allowed())
                    .isTrue();
        }
        RateLimiter.Decision denied = limiter.tryAcquire("login:a:1.2.3.4", 5, Duration.ofMinutes(1));
        assertThat(denied.allowed()).isFalse();
        assertThat(denied.retryAfterSeconds()).isBetween(1L, 60L);
        // Outra chave não é afetada.
        assertThat(limiter.tryAcquire("login:b:1.2.3.4", 5, Duration.ofMinutes(1))
                        .allowed())
                .isTrue();
    }

    @Test
    void mapaDeChavesNaoCresceSemTeto() {
        RateLimiter limiter = new RateLimiter(properties(100));
        for (int i = 0; i < 5_000; i++) {
            limiter.tryAcquire("anon-read:ip:10.0." + (i / 256) + "." + (i % 256), 120, Duration.ofMinutes(1));
        }
        assertThat(limiter.size()).isLessThanOrEqualTo(100);
    }
}
