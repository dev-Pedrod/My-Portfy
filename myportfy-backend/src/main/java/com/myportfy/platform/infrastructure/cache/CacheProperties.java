package com.myportfy.platform.infrastructure.cache;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cache distribuído opcional (REDIS_URL). Sem a variável, a aplicação
 * sobe normalmente e lê direto do banco — o cache nunca é requisito.
 * Formato: redis://usuario:senha@host:porta ou rediss:// (TLS).
 */
@ConfigurationProperties("cache")
public record CacheProperties(String redisUrl) {

    public boolean enabled() {
        return redisUrl != null && !redisUrl.isBlank();
    }
}
