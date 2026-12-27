package com.myportfy.authentication.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/**
 * Contagem efêmera de falhas de login por identificador+IP, para o
 * degrau progressivo do desafio anti-robô (#880): {@value
 * #FAILURE_THRESHOLD} falhas dentro da janela de {@value
 * #WINDOW_MINUTES} minutos ligam a exigência do token até um login
 * bem-sucedido ou a janela expirar.
 *
 * <p>Mesmo desenho do rate limiter da casa: memória local com TTL
 * (Caffeine), teto de chaves, sem persistência em banco — a janela
 * é de minutos e o contador é sinal de abuso, não dado. Vale por
 * instância (deploy atual: uma); a janela nasce na primeira falha
 * e não renova nas seguintes (expiração da escrita inicial).</p>
 */
@Component
public class LoginFailureTracker {

    static final int FAILURE_THRESHOLD = 3;
    static final int WINDOW_MINUTES = 15;
    private static final int MAX_KEYS = 10_000;

    private final Cache<String, AtomicInteger> failures;
    private final int threshold;

    public LoginFailureTracker() {
        this(FAILURE_THRESHOLD, Duration.ofMinutes(WINDOW_MINUTES));
    }

    /** Janela/limiar parametrizáveis para o teste provar a expiração sem esperar. */
    LoginFailureTracker(int threshold, Duration window) {
        this.threshold = threshold;
        this.failures = Caffeine.newBuilder()
                .maximumSize(MAX_KEYS)
                .expireAfterWrite(window)
                .build();
    }

    /** O par já atingiu o limiar: as próximas tentativas exigem o desafio. */
    public boolean challengeRequired(String identifier, String ip) {
        AtomicInteger count = failures.getIfPresent(key(identifier, ip));
        return count != null && count.get() >= threshold;
    }

    public void recordFailure(String identifier, String ip) {
        failures.get(key(identifier, ip), k -> new AtomicInteger()).incrementAndGet();
    }

    /** Login bem-sucedido zera a contagem do par na hora. */
    public void clear(String identifier, String ip) {
        failures.invalidate(key(identifier, ip));
    }

    private static String key(String identifier, String ip) {
        String normalized = identifier == null ? "" : identifier.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 254) {
            normalized = normalized.substring(0, 254);
        }
        return "login-failures:" + normalized + ":" + (ip == null ? "unknown" : ip);
    }
}
