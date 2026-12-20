package com.myportfy.shared.infrastructure.cache;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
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
}
