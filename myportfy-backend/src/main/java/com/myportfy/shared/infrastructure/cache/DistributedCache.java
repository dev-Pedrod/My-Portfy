package com.myportfy.shared.infrastructure.cache;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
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

    @Autowired
    public DistributedCache(CacheProperties properties, ObjectMapper mapper, MeterRegistry meters,
                            Tracer tracer) {
        this.mapper = mapper;
        this.tracer = tracer;
        // Latência da operação no Redis (só operation=get|put, sem
        // chave: chave carrega id e explodiria a cardinalidade).
        this.getTimer = operationTimer(meters, "get");
        this.putTimer = operationTimer(meters, "put");
        this.redis = properties.enabled() ? connect(properties.redisUrl()) : null;
        if (this.redis == null) {
            log.info("Cache distribuído desativado (REDIS_URL vazia); leituras vão direto ao banco.");
        }
    }

    /** Construtor para teste, com template já montado (ou null = desativado). */
    DistributedCache(StringRedisTemplate redis, ObjectMapper mapper) {
        this.redis = redis;
        this.mapper = mapper;
        this.tracer = Tracer.NOOP;
        this.getTimer = null;
        this.putTimer = null;
    }

    private static Timer operationTimer(MeterRegistry meters, String operation) {
        return Timer.builder("myportfy.cache.operation")
                .description("Latência das operações no cache distribuído")
                .tag("operation", operation)
                .register(meters);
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
        return tracer.nextSpan().name("cache " + operation)
                .tag("cache.operation", operation).start();
    }

    public boolean enabled() {
        return redis != null;
    }

    /** Campo numerico do INFO do Redis para gauge; -1 sem Redis/erro. */
    public double redisInfo(String field) {
        if (redis == null) return -1;
        try {
            var info = redis.execute((org.springframework.data.redis.core.RedisCallback<java.util.Properties>)
                    connection -> connection.serverCommands().info());
            String value = info == null ? null : info.getProperty(field);
            return value == null ? -1 : Double.parseDouble(value.trim());
        } catch (Exception e) {
            return -1;
        }
    }

    /** Chaves no banco atual para gauge; -1 sem Redis/erro. */
    public double redisKeys() {
        if (redis == null) return -1;
        try {
            Long size = redis.execute((org.springframework.data.redis.core.RedisCallback<Long>)
                    connection -> connection.serverCommands().dbSize());
            return size == null ? -1 : size.doubleValue();
        } catch (Exception e) {
            return -1;
        }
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
            redis.opsForValue().set(key, mapper.writeValueAsString(value),
                    ttl.plusMillis(jitterMs));
        } catch (Exception e) {
            result = "error";
            onError("escrita", key, e);
        } finally {
            span.tag("cache.result", result).end();
            record(putTimer, start);
        }
    }

    public void evict(String... keys) {
        if (redis == null) {
            return;
        }
        // Dentro de transação, invalidar já permitiria leitura
        // concorrente repovoar com dado pré-commit; adia para o
        // afterCommit (rollback não invalida nada).
        if (deferToAfterCommit(() -> evictNow(keys))) {
            return;
        }
        evictNow(keys);
    }

    private void evictNow(String... keys) {
        try {
            for (String key : keys) {
                redis.delete(key);
            }
        } catch (Exception e) {
            onError("invalidação", String.join(",", keys), e);
        }
    }

    private boolean deferToAfterCommit(Runnable action) {
        if (!TransactionSynchronizationManager
                .isSynchronizationActive()) {
            return false;
        }
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        action.run();
                    }
                });
        return true;
    }

    /**
     * Invalida por prefixo (ex.: todas as páginas do feed público) com
     * SCAN incremental: KEYS bloqueia o Redis e materializa todas as
     * chaves de uma vez; aqui o cursor anda em lotes e apaga em lotes,
     * memória O(lote) mesmo com muitas páginas em cache.
     */
    public void evictByPrefix(String prefix) {
        if (redis == null) {
            return;
        }
        if (deferToAfterCommit(() -> evictByPrefixNow(prefix))) {
            return;
        }
        evictByPrefixNow(prefix);
    }

    // Padrão restrito ao prefixo e teto de lotes: SCAN nunca varre
    // o Redis inteiro nem roda sem limite em caminho quente; o que
    // passar do teto expira pelo TTL curto das páginas.
    private static final int MAX_SCAN_BATCHES = 20;

    private void evictByPrefixNow(String prefix) {
        try (Cursor<String> cursor = redis.scan(ScanOptions.scanOptions()
                .match(prefix + "*")
                .count(100)
                .build())) {
            var batch = new java.util.ArrayList<String>(100);
            int batches = 0;
            while (cursor.hasNext() && batches < MAX_SCAN_BATCHES) {
                batch.add(cursor.next());
                if (batch.size() == 100) {
                    redis.delete(java.util.List.copyOf(batch));
                    batch.clear();
                    batches++;
                }
            }
            if (!batch.isEmpty()) {
                redis.delete(java.util.List.copyOf(batch));
            }
        } catch (Exception e) {
            onError("invalidação por prefixo", prefix, e);
        }
    }

    private void onError(String operation, String key, Exception e) {
        errors.incrementAndGet();
        log.warn("Cache distribuído falhou na {} da chave {} ({}); seguindo sem cache.",
                operation, key, e.getMessage());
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
            LettuceClientConfiguration.LettuceClientConfigurationBuilder client =
                    LettuceClientConfiguration.builder()
                            .commandTimeout(Duration.ofMillis(300))
                            .shutdownTimeout(Duration.ofMillis(100));
            if ("rediss".equalsIgnoreCase(uri.getScheme())) {
                client.useSsl();
            }
            LettuceConnectionFactory factory =
                    new LettuceConnectionFactory(config, client.build());
            factory.afterPropertiesSet();
            StringRedisTemplate template = new StringRedisTemplate(factory);
            template.afterPropertiesSet();
            log.info("Cache distribuído ativo em {}:{}.", config.getHostName(), config.getPort());
            return template;
        } catch (Exception e) {
            log.warn("REDIS_URL inválida ou Redis inacessível na inicialização ({}); "
                    + "seguindo sem cache.", e.getMessage());
            return null;
        }
    }
}
