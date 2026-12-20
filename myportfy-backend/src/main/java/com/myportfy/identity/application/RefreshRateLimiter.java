package com.myportfy.identity.application;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Rate limit simples em memoria do endpoint de refresh, por IP: protege
 * contra abuso sem custo de infraestrutura. Janela fixa de 1 minuto;
 * entradas velhas sao descartadas na propria checagem.
 */
@Component
public class RefreshRateLimiter {

    static final int MAX_PER_MINUTE = 30;
    private static final Duration WINDOW = Duration.ofMinutes(1);

    private record Window(Instant start, int count) {
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public boolean tryAcquire(String key) {
        Instant now = Instant.now();
        Window updated = windows.compute(key, (k, current) -> {
            if (current == null || current.start().plus(WINDOW).isBefore(now)) {
                return new Window(now, 1);
            }
            return new Window(current.start(), current.count() + 1);
        });
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(e -> e.getValue().start().plus(WINDOW).isBefore(now));
        }
        return updated.count() <= MAX_PER_MINUTE;
    }
}
