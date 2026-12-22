package com.myportfy.platform.infrastructure.cache;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Remoção de chaves do cache, adiada para depois do commit quando há transação. */
final class CacheEviction {

    private static final Logger log = LoggerFactory.getLogger(CacheEviction.class);

    private final java.util.function.Supplier<StringRedisTemplate> redis;
    private final java.util.function.BiConsumer<String, Exception> onError;

    CacheEviction(
            java.util.function.Supplier<StringRedisTemplate> redis,
            java.util.function.BiConsumer<String, Exception> onError) {
        this.redis = redis;
        this.onError = onError;
    }

    void evict(String... keys) {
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
                redis.get().delete(key);
            }
        } catch (Exception e) {
            onError.accept("invalidação", e);
        }
    }

    private boolean deferToAfterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            return false;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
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
    void evictByPrefix(String prefix) {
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
        try (org.springframework.data.redis.core.Cursor<String> cursor = redis.get()
                .scan(org.springframework.data.redis.core.ScanOptions.scanOptions()
                        .match(prefix + "*")
                        .count(100)
                        .build())) {
            var batch = new java.util.ArrayList<String>(100);
            int batches = 0;
            while (cursor.hasNext() && batches < MAX_SCAN_BATCHES) {
                batch.add(cursor.next());
                if (batch.size() == 100) {
                    redis.get().delete(java.util.List.copyOf(batch));
                    batch.clear();
                    batches++;
                }
            }
            if (!batch.isEmpty()) {
                redis.get().delete(java.util.List.copyOf(batch));
            }
        } catch (Exception e) {
            onError.accept("invalidação por prefixo", e);
        }
    }
}
