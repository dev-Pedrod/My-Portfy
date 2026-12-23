package com.myportfy.moderation.application;

import com.myportfy.platform.infrastructure.cache.DistributedCache;
import org.springframework.stereotype.Component;

/**
 * Invalidação das visões públicas afetadas por uma ação de
 * moderação: o feed público e o portfólio público cacheado (sem
 * isso, o post moderado seguia visível na seção POSTS até o TTL).
 */
@Component
class ModerationCacheEviction {

    private final DistributedCache cache;

    ModerationCacheEviction(DistributedCache cache) {
        this.cache = cache;
    }

    void evictPublicViews() {
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
    }
}
