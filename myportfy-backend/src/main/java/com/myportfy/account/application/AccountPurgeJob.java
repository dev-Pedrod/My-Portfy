package com.myportfy.account.application;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Roda o expurgo das contas cuja janela de retorno fechou (#763):
 * uma vez por dia, em lote. Sem estado proprio — os candidatos sao
 * derivados do disabled_at a cada rodada.
 */
@Component
@Slf4j
public class AccountPurgeJob {

    private final PurgeExpiredAccounts purge;

    public AccountPurgeJob(PurgeExpiredAccounts purge) {
        this.purge = purge;
    }

    @Scheduled(cron = "0 30 3 * * *")
    public void run() {
        int purged = purge.purge();
        if (purged > 0) {
            log.info("Account purge finished: {} account(s) anonymized", purged);
        }
    }
}
