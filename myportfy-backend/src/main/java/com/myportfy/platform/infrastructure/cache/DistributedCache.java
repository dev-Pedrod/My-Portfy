package com.myportfy.platform.infrastructure.cache;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Cache-aside distribuído sobre Redis, opcional e tolerante a falha:
 * sem REDIS_URL, ou com o Redis fora do ar, toda leitura cai para o
 * fornecedor (banco) e nada quebra. Timeout curto para o cache nunca
 * segurar a requisição, jitter no TTL contra expiração em massa e
 * contadores de hit/miss para acompanhar a efetividade.
 *
 * Só entra aqui dado público/compartilhável — nunca dado personalizado,
 * token ou dado sensível. Única exceção: contador agregado por usuário
 * sem conteúdo (ex.: notificações não lidas), chaveado pelo id e com
 * TTL curto + invalidação na escrita.
 */
@Component
public class DistributedCache {

    private static final Logger log = LoggerFactory.getLogger(DistributedCache.class);

    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;
    private final AtomicLong hits = new AtomicLong();
    private final AtomicLong misses = new AtomicLong();
    private final AtomicLong errors = new AtomicLong();
    private final Timer getTimer;
    private final Timer putTimer;
    private final Tracer tracer;
    private final CacheEviction eviction;

    @Autowired
    public DistributedCache(CacheProperties properties, ObjectMapper mapper, MeterRegistry meters, Tracer tracer) {
        this.mapper = mapper;
        this.tracer = tracer;
        // Latência da operação no Redis (só operation=get|put, sem
        // chave: chave carrega id e explodiria a cardinalidade).
        this.getTimer = CacheTracing.operationTimer(meters, "get");
        this.putTimer = CacheTracing.operationTimer(meters, "put");
        this.redis = properties.enabled() ? connect(properties.redisUrl()) : null;
        this.eviction = new CacheEviction(() -> this.redis, (op, e) -> onError(op, "", e));
        if (this.redis == null) {
            log.info("Cache distribuído desativado (REDIS_URL vazia); leituras vão direto ao banco.");
        }
    }

    /** Construtor para teste, com template já montado (ou null = desativado). */
    DistributedCache(StringRedisTemplate redis, ObjectMapper mapper) {
        this.redis = redis;
        this.eviction = new CacheEviction(() -> this.redis, (op, e) -> onError(op, "", e));
        this.mapper = mapper;
        this.tracer = Tracer.NOOP;
        this.getTimer = null;
        this.putTimer = null;
    }

    private void record(Timer timer, long startNanos) {
        if (timer != null) {
            timer.record(System.nanoTime() - startNanos, java.util.concurrent.TimeUnit.NANOSECONDS);
        }
    }

    /**
     * Span filho da request para a operação no Redis: só operação e
     * resultado (hit/miss/error) — nunca a chave, que carrega id.
     * Sem tracing ligado o span não é gravado e o custo é mínimo.
     */
    private Span startSpan(String operation) {
        return CacheTracing.startSpan(tracer, operation);
    }

    public boolean enabled() {
        return redis != null;
    }

    /** Campo numerico do INFO do Redis para gauge; -1 sem Redis/erro. */
    public double redisInfo(String field) {
        return new CacheDiagnostics(redis).redisInfo(field);
    }

    public double redisKeys() {
        return new CacheDiagnostics(redis).redisKeys();
    }

    public long hits() {
        return hits.get();
    }

    public long misses() {
        return misses.get();
    }

    public long errors() {
        return errors.get();
    }

    /**
     * Lê do cache; em miss (ou qualquer falha do Redis) executa o
     * fornecedor, grava com TTL + jitter e devolve o valor.
     */
    public <T> T getOrLoad(String key, Duration ttl, Class<T> type, Supplier<T> loader) {
        Optional<T> cached = get(key, type);
        if (cached.isPresent()) {
            return cached.get();
        }
        T value = loader.get();
        if (value != null) {
            put(key, value, ttl);
        }
        return value;
    }

    public <T> T getOrLoad(String key, Duration ttl, TypeReference<T> type, Supplier<T> loader) {
        if (redis != null) {
            long start = System.nanoTime();
            Span span = startSpan("get");
            String result = "miss";
            try (var scope = tracer.withSpan(span)) {
                String json = redis.opsForValue().get(key);
                if (json != null) {
                    hits.incrementAndGet();
                    result = "hit";
                    return mapper.readValue(json, type);
                }
                misses.incrementAndGet();
            } catch (Exception e) {
                result = "error";
                onError("leitura", key, e);
            } finally {
                span.tag("cache.result", result).end();
                record(getTimer, start);
            }
        }
        T value = loader.get();
        if (value != null) {
            put(key, value, ttl);
        }
        return value;
    }

    public <T> Optional<T> get(String key, Class<T> type) {
        if (redis == null) {
            return Optional.empty();
        }
        long start = System.nanoTime();
        Span span = startSpan("get");
        String result = "miss";
        try (var scope = tracer.withSpan(span)) {
            String json = redis.opsForValue().get(key);
            if (json == null) {
                misses.incrementAndGet();
                return Optional.empty();
            }
            hits.incrementAndGet();
            result = "hit";
            return Optional.ofNullable(mapper.readValue(json, type));
        } catch (Exception e) {
            result = "error";
            onError("leitura", key, e);
            return Optional.empty();
        } finally {
            span.tag("cache.result", result).end();
            record(getTimer, start);
        }
    }

    public void put(String key, Object value, Duration ttl) {
        if (redis == null) {
            return;
        }
        long start = System.nanoTime();
        Span span = startSpan("put");
        String result = "success";
        try (var scope = tracer.withSpan(span)) {
            // Jitter de até 10% do TTL: chaves gravadas juntas não expiram juntas.
            long jitterMs = ThreadLocalRandom.current().nextLong(Math.max(1, ttl.toMillis() / 10));
            redis.opsForValue().set(key, mapper.writeValueAsString(value), ttl.plusMillis(jitterMs));
        } catch (Exception e) {
            result = "error";
            onError("escrita", key, e);
        } finally {
            span.tag("cache.result", result).end();
            record(putTimer, start);
        }
    }

    private StringRedisTemplate connect(String redisUrl) {
        try {
            URI uri = URI.create(redisUrl.trim());
            RedisStandaloneConfiguration config = new RedisStandaloneConfiguration();
            config.setHostName(uri.getHost());
            config.setPort(uri.getPort() > 0 ? uri.getPort() : 6379);
            if (uri.getUserInfo() != null) {
                String[] parts = uri.getUserInfo().split(":", 2);
                if (parts.length == 2) {
                    config.setUsername(parts[0]);
                    config.setPassword(parts[1]);
                } else {
                    config.setPassword(parts[0]);
                }
            }
            if (uri.getPath() != null && uri.getPath().length() > 1) {
                config.setDatabase(Integer.parseInt(uri.getPath().substring(1)));
            }
            LettuceClientConfiguration.LettuceClientConfigurationBuilder client = LettuceClientConfiguration.builder()
                    .commandTimeout(Duration.ofMillis(300))
                    .shutdownTimeout(Duration.ofMillis(100));
            if ("rediss".equalsIgnoreCase(uri.getScheme())) {
                client.useSsl();
            }
            LettuceConnectionFactory factory = new LettuceConnectionFactory(config, client.build());
            factory.afterPropertiesSet();
            StringRedisTemplate template = new StringRedisTemplate(factory);
            template.afterPropertiesSet();
            log.info("Cache distribuído ativo em {}:{}.", config.getHostName(), config.getPort());
            return template;
        } catch (Exception e) {
            log.warn(
                    "REDIS_URL inválida ou Redis inacessível na inicialização ({}); " + "seguindo sem cache.",
                    e.getMessage());
            return null;
        }
    }

    public void evict(String... keys) {
        eviction.evict(keys);
    }

    public void evictByPrefix(String prefix) {
        eviction.evictByPrefix(prefix);
    }

    private void onError(String operation, String key, Exception e) {
        errors.incrementAndGet();
        log.warn(
                "Cache distribuído falhou na {} da chave {} ({}); seguindo sem cache.", operation, key, e.getMessage());
    }
}
