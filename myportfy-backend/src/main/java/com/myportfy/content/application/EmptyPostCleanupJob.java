package com.myportfy.content.application;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Roda a limpeza dos posts vazios abandonados (#1042): uma vez
 * por dia, em lote. Sem estado próprio — os candidatos são
 * derivados do {@code created_at} a cada rodada.
 */
@Component
@Slf4j
public class EmptyPostCleanupJob {

    private final PurgeEmptyPosts purge;

    public EmptyPostCleanupJob(PurgeEmptyPosts purge) {
        this.purge = purge;
    }

    @Scheduled(cron = "0 45 3 * * *")
    public void run() {
        int purged = purge.purge();
        if (purged > 0) {
            log.info("Empty post cleanup finished: {} abandoned post(s) deleted", purged);
        }
    }
}
