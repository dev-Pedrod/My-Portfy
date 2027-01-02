package com.myportfy.account.application;

import com.myportfy.account.domain.User;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import org.springframework.stereotype.Component;

/** Invalida caches que exibem nome/foto do autor (portfólio público). */
@Component
class AuthorCacheEviction {

    private final DistributedCache cache;

    AuthorCacheEviction(DistributedCache cache) {
        this.cache = cache;
    }

    void evictAuthor(User user) {
        if (user.getUsername() != null) {
            cache.evict("portfolio:public:" + user.getUsername().toLowerCase());
        }
    }
}
