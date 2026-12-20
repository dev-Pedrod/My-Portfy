package com.myportfy.shared.application.ratelimit;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Rate limit em memória (Bucket4j + Caffeine): token bucket por chave,
 * sem gastar comandos do Redis/Upstash por requisição. O cache tem teto
 * de chaves e expiração, então IPs/identificadores sintéticos em massa
 * não fazem o mapa crescer sem limite — chaves velhas são despejadas e
 * um bucket despejado simplesmente recomeça cheio.
 *
 * <p>Como é memória local, o limite vale por instância (deploy atual:
 * uma). Com mais instâncias, o teto efetivo multiplica pelo número
 * delas; nesse dia o bucket migra para o Redis já existente.</p>
 *
 * <p>A chave deve carregar o escopo (ex.: {@code login:ip:...}): o
 * limite/janela valem da primeira criação do bucket daquela chave.</p>
 */
@Component
public class RateLimiter {

    /** Resultado de uma tentativa; {@code retryAfterSeconds} só quando negada. */
    public record Decision(boolean allowed, long retryAfterSeconds) {
    }

    private final Cache<String, Bucket> buckets;

    public RateLimiter(RateLimitProperties properties) {
        this.buckets = Caffeine.newBuilder()
                .maximumSize(properties.maxKeys())
                // Maior janela usada é 1h (cadastro/e-mail); depois de 2h
                // sem escrita o bucket já teria reabastecido por completo.
                .expireAfterWrite(Duration.ofHours(2))
                .build();
    }

    /** Consome uma unidade da chave; negado devolve o Retry-After em segundos. */
    public Decision tryAcquire(String key, int limit, Duration window) {
        Bucket bucket = buckets.get(key, k -> Bucket.builder()
                .addLimit(limitConfig -> limitConfig
                        .capacity(limit)
                        .refillGreedy(limit, window))
                .build());
        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) {
            return new Decision(true, 0);
        }
        long retryAfter = Math.max(1,
                (probe.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L);
        return new Decision(false, retryAfter);
    }

    /** Chaves vivas no momento (observabilidade/teste do teto). */
    int size() {
        buckets.cleanUp();
        return (int) buckets.estimatedSize();
    }
}
