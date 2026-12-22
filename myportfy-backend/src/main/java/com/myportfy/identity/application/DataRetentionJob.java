package com.myportfy.identity.application;

import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Expurgo diário de retenção (docs/data-retention.md). */
@Component
public class DataRetentionJob {

    private final DataRetentionService retention;

    public DataRetentionJob(DataRetentionService retention) {
        this.retention = retention;
    }

    @Scheduled(
            fixedDelayString = "${retention.purge-delay-ms:86400000}",
            initialDelayString = "${retention.purge-initial-delay-ms:600000}")
    public void purge() {
        retention.purge(Instant.now());
    }
}
