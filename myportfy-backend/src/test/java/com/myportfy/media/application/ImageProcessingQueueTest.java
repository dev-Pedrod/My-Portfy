package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.shared.domain.FileException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Fila de processamento de imagem (#1106): a chamada espera o
 * resultado e, com a fila cheia, recebe o 503 amigável na hora em vez
 * de pendurar ou alocar memória sem teto.
 */
class ImageProcessingQueueTest {

    @Test
    void devolveOResultadoDaConversao() {
        ImageProcessingQueue queue = new ImageProcessingQueue(1, 1);

        assertThat(queue.run(() -> 42)).isEqualTo(42);
    }

    @Test
    void excecaoDaConversaoPropagaSemEmbrulho() {
        ImageProcessingQueue queue = new ImageProcessingQueue(1, 1);
        FileException failure = new FileException("falha de teste");

        assertThatThrownBy(() -> queue.run(() -> {
                    throw failure;
                }))
                .isSameAs(failure);
    }

    @Test
    void filaCheiaRejeitaCom503Amigavel() throws Exception {
        ImageProcessingQueue queue = new ImageProcessingQueue(1, 1);
        CountDownLatch workerBusy = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);

        Thread first = new Thread(() -> queue.run(() -> {
            workerBusy.countDown();
            release.await(10, TimeUnit.SECONDS);
            return 1;
        }));
        first.start();
        assertThat(workerBusy.await(10, TimeUnit.SECONDS)).isTrue();

        AtomicReference<Object> queuedResult = new AtomicReference<>();
        Thread second = new Thread(() -> queuedResult.set(queue.run(() -> 2)));
        second.start();
        // A segunda chamada ocupa a única vaga de espera (fica bloqueada
        // aguardando o resultado) antes da terceira tentar entrar.
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (second.getState() != Thread.State.WAITING && System.nanoTime() < deadline) {
            Thread.sleep(10);
        }
        assertThat(second.getState()).isEqualTo(Thread.State.WAITING);

        assertThatThrownBy(() -> queue.run(() -> 3))
                .isInstanceOf(FileException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.SERVICE_UNAVAILABLE, "IMAGE_PROCESSING_BUSY");

        release.countDown();
        first.join(10_000);
        second.join(10_000);
        assertThat(queuedResult.get()).isEqualTo(2);
    }
}
