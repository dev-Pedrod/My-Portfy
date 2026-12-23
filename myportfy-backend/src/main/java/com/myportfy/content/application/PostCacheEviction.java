package com.myportfy.content.application;

import com.myportfy.platform.infrastructure.cache.DistributedCache;
import org.springframework.stereotype.Component;

/**
 * Invalidação das visões públicas afetadas por uma mudança em post:
 * o feed público e os portfólios públicos.
 */
@Component
class PostCacheEviction {

    private final DistributedCache cache;

    PostCacheEviction(DistributedCache cache) {
        this.cache = cache;
    }

    void evictPublicViews() {
        cache.evictByPrefix("content:feed:public:");
        cache.evictByPrefix("portfolio:public:");
    }
}
