package com.myportfy.identity.application;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Rate limit simples em memoria dos endpoints publicos de auth
 * (refresh, forgot/reactivate que disparam e-mail e falhas de login):
 * protege contra abuso sem custo de infraestrutura. Janela fixa por
 * chave; entradas velhas sao descartadas na propria checagem. Como e
 * memoria local, o limite vale por instancia (deploy atual: uma).
 */
@Component
public class RefreshRateLimiter {

    static final int MAX_PER_MINUTE = 30;
    private static final Duration WINDOW = Duration.ofMinutes(1);

    private record Window(Instant start, int count) {
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public boolean tryAcquire(String key) {
        return tryAcquire(key, MAX_PER_MINUTE, WINDOW);
    }

    /** Consome uma unidade da janela; false quando o teto ja foi atingido. */
    public boolean tryAcquire(String key, int limit, Duration window) {
        return record(key, window) <= limit;
    }

    /** True se a chave ja atingiu o teto na janela (sem consumir). */
    public boolean isBlocked(String key, int limit, Duration window) {
        Window current = windows.get(key);
        return current != null
                && !current.start().plus(window).isBefore(Instant.now())
                && current.count() >= limit;
    }

    /** Registra uma ocorrencia (ex.: falha de login) e devolve o total da janela. */
    public int record(String key, Duration window) {
        Instant now = Instant.now();
        Window updated = windows.compute(key, (k, current) -> {
            if (current == null || current.start().plus(window).isBefore(now)) {
                return new Window(now, 1);
            }
            return new Window(current.start(), current.count() + 1);
        });
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(e -> e.getValue().start().plus(window).isBefore(now));
        }
        return updated.count();
    }
}
