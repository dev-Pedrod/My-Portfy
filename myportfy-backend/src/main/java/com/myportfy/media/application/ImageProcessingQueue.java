package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.springframework.http.HttpStatus;

/**
 * Fila única do processamento pesado de imagem (#1106): toda
 * decodificação/conversão de upload passa por aqui, com poucos
 * trabalhadores e espera limitada, para envios simultâneos (post,
 * comentário, portfólio, perfil) não somarem rasters até estourar o
 * heap. A thread chamadora espera o resultado, então o fluxo segue
 * síncrono para quem enviou; com a fila cheia, a resposta é rápida e
 * amigável (503 {@code IMAGE_PROCESSING_BUSY}) em vez de pendurar a
 * requisição até o timeout ou alocar memória sem teto.
 *
 * <p>Dimensionamento pela memória: com o heap de 224 MB e a base do
 * app (~120 MB), 2 trabalhadores com pico de ~48 MB por conversão
 * (raster de até 8 MP mais intermediários) somam ~216 MB no pior
 * caso, dentro do heap. O orçamento completo de memória do processo
 * está em docs/jvm-render.md. A fila de espera (4) só guarda os
 * bytes de entrada de quem aguarda, sem raster.
 */
final class ImageProcessingQueue {

    static final int WORKERS = 2;
    static final int QUEUE_CAPACITY = 4;

    private final ThreadPoolExecutor executor;

    ImageProcessingQueue(int workers, int queueCapacity) {
        this.executor = new ThreadPoolExecutor(
                workers,
                workers,
                0L,
                TimeUnit.MILLISECONDS,
                new ArrayBlockingQueue<>(queueCapacity),
                runnable -> {
                    Thread thread = new Thread(runnable, "image-processing");
                    thread.setDaemon(true);
                    return thread;
                },
                new ThreadPoolExecutor.AbortPolicy());
    }

    static ImageProcessingQueue createDefault() {
        return new ImageProcessingQueue(WORKERS, QUEUE_CAPACITY);
    }

    /** Executa a conversão num trabalhador da fila e devolve o resultado a quem chamou. */
    <T> T run(Callable<T> conversion) {
        final Future<T> future;
        try {
            future = executor.submit(conversion);
        } catch (RejectedExecutionException e) {
            throw busy();
        }
        try {
            return future.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            future.cancel(true);
            throw busy();
        } catch (ExecutionException e) {
            Throwable cause = e.getCause();
            if (cause instanceof RuntimeException runtimeException) {
                throw runtimeException;
            }
            if (cause instanceof Error error) {
                throw error;
            }
            throw new FileException("Erro ao processar a imagem.");
        }
    }

    private static FileException busy() {
        return new FileException(
                "Muitas imagens sendo processadas agora. Tente novamente em instantes.",
                "IMAGE_PROCESSING_BUSY",
                HttpStatus.SERVICE_UNAVAILABLE);
    }
}
