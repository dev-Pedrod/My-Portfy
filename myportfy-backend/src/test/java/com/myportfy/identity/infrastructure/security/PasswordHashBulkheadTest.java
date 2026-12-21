package com.myportfy.identity.infrastructure.security;

import com.myportfy.shared.domain.ServiceBusyException;
import com.myportfy.shared.application.ratelimit.RateLimitProperties;
import org.junit.jupiter.api.Test;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordHashBulkheadTest {

    @Test
    void excedenteEhRecusadoSemEnfileirar() throws Exception {
        PasswordHashBulkhead bulkhead = new PasswordHashBulkhead(
                new RateLimitProperties(2, 10_000, 5, 20, 5, 20,
                        120, 30, 60, 20, 10, 1));
        CountDownLatch hashStarted = new CountDownLatch(1);
        CountDownLatch releaseHash = new CountDownLatch(1);
        ExecutorService executor = Executors.newSingleThreadExecutor();
        try {
            Future<String> running = executor.submit(() -> bulkhead.execute(() -> {
                hashStarted.countDown();
                try {
                    releaseHash.await(5, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return "hash";
            }));
            assertThat(hashStarted.await(5, TimeUnit.SECONDS)).isTrue();

            // Semáforo cheio: recusa imediata com 503 + Retry-After.
            assertThatThrownBy(() -> bulkhead.execute(() -> "outro"))
                    .isInstanceOf(ServiceBusyException.class)
                    .satisfies(e -> {
                        ServiceBusyException busy = (ServiceBusyException) e;
                        assertThat(busy.getStatus().value()).isEqualTo(503);
                        assertThat(busy.getRetryAfterSeconds()).isPositive();
                    });

            releaseHash.countDown();
            assertThat(running.get(5, TimeUnit.SECONDS)).isEqualTo("hash");
            // Permissão devolvida: o próximo hash roda.
            assertThat(bulkhead.execute(() -> "ok")).isEqualTo("ok");
        } finally {
            executor.shutdownNow();
        }
    }
}
