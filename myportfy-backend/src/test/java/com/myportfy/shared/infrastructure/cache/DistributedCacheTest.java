package com.myportfy.shared.infrastructure.cache;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class DistributedCacheTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void desativado_sem_redis_url_sempre_carrega_do_fornecedor() {
        DistributedCache cache = new DistributedCache(new CacheProperties(null), mapper,
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);
        AtomicInteger loads = new AtomicInteger();

        String value = cache.getOrLoad("k", Duration.ofMinutes(1), String.class,
                () -> "v" + loads.incrementAndGet());

        assertEquals("v1", value);
        assertEquals(false, cache.enabled());
    }

    @Test
    @SuppressWarnings("unchecked")
    void hit_nao_chama_fornecedor_e_miss_grava_com_ttl() throws Exception {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get("hit")).thenReturn(mapper.writeValueAsString("cached"));
        when(ops.get("miss")).thenReturn(null);
        DistributedCache cache = new DistributedCache(redis, mapper);
        AtomicInteger loads = new AtomicInteger();

        assertEquals("cached", cache.getOrLoad("hit", Duration.ofMinutes(1), String.class,
                () -> "loaded" + loads.incrementAndGet()));
        assertEquals("loaded1", cache.getOrLoad("miss", Duration.ofMinutes(1), String.class,
                () -> "loaded" + loads.incrementAndGet()));

        assertEquals(1, cache.hits());
        assertEquals(1, cache.misses());
        verify(ops).set(eq("miss"), anyString(), any(Duration.class));
        verify(ops, never()).set(eq("hit"), anyString(), any(Duration.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void redis_fora_do_ar_cai_para_o_fornecedor_sem_quebrar() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get(anyString())).thenThrow(new RuntimeException("connection refused"));
        DistributedCache cache = new DistributedCache(redis, mapper);

        assertEquals("loaded", cache.getOrLoad("k", Duration.ofMinutes(1), String.class,
                () -> "loaded"));
        assertEquals(1, cache.errors());
    }

    @Test
    @SuppressWarnings("unchecked")
    void invalidacao_por_prefixo_usa_scan_em_lotes_sem_keys() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        Cursor<String> cursor = mock(Cursor.class);
        var keys = java.util.stream.IntStream.range(0, 250)
                .mapToObj(i -> "content:feed:public:" + i)
                .toList();
        var iterator = keys.iterator();
        when(cursor.hasNext()).thenAnswer(invocation -> iterator.hasNext());
        when(cursor.next()).thenAnswer(invocation -> iterator.next());
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);

        new DistributedCache(redis, mapper).evictByPrefix("content:feed:public:");

        verify(redis, never()).keys(anyString());
        var captor = org.mockito.ArgumentCaptor.forClass(java.util.Collection.class);
        verify(redis, times(3)).delete(captor.capture());
        assertEquals(java.util.List.of(100, 100, 50),
                captor.getAllValues().stream().map(java.util.Collection::size).toList());
        verify(cursor).close();
    }

    @Test
    void invalidacao_dentro_de_transacao_so_apos_commit() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        DistributedCache cache = new DistributedCache(redis, mapper);
        org.springframework.transaction.support
                .TransactionSynchronizationManager.initSynchronization();
        try {
            cache.evict("content:feed:public:0");
            cache.evictByPrefix("content:feed:public:");
            // Nada invalidado antes do commit: leitura concorrente
            // não repovoa com dado pré-commit e rollback não invalida.
            verify(redis, never()).delete(anyString());
            verify(redis, never()).scan(any(ScanOptions.class));
            var syncs = org.springframework.transaction.support
                    .TransactionSynchronizationManager
                    .getSynchronizations();
            assertEquals(2, syncs.size());
            syncs.forEach(org.springframework.transaction.support
                    .TransactionSynchronization::afterCommit);
            verify(redis).delete("content:feed:public:0");
            verify(redis).scan(any(ScanOptions.class));
        } finally {
            org.springframework.transaction.support
                    .TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
