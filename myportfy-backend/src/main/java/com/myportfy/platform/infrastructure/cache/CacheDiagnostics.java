package com.myportfy.platform.infrastructure.cache;

import org.springframework.data.redis.core.StringRedisTemplate;

/** INFO e tamanho do Redis para gauges de observabilidade. */
final class CacheDiagnostics {

    private final StringRedisTemplate redis;

    CacheDiagnostics(StringRedisTemplate redis) {
        this.redis = redis;
    }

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
}
