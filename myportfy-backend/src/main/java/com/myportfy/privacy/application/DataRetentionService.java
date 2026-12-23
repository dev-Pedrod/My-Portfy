package com.myportfy.privacy.application;

import java.time.Instant;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Retenção LGPD (docs/data-retention.md): expurgo periódico do que
 * passou do prazo, sem reter o dado eliminado no log — só contagens.
 *
 * <p>Este serviço só orquestra: o expurgo por prazo mora em
 * {@link ExpiredDataPurge} e a anonimização de contas excluídas, em
 * {@link DisabledUserAnonymizer}; quem apaga é a porta de retenção
 * de cada módulo dono do dado, sem SQL atravessando fronteira.
 */
@Service
@Slf4j
public class DataRetentionService {

    private final ExpiredDataPurge expiredPurge;
    private final DisabledUserAnonymizer anonymizer;

    public DataRetentionService(ExpiredDataPurge expiredPurge, DisabledUserAnonymizer anonymizer) {
        this.expiredPurge = expiredPurge;
        this.anonymizer = anonymizer;
    }

    public record PurgeResult(
            int anonymizedUsers, int notifications, int activities, int tokens, int deletedComments) {}

    @Transactional
    public PurgeResult purge(Instant now) {
        ExpiredDataPurge.Counts counts = expiredPurge.purgeExpired(now);
        int anonymized = anonymizer.anonymizeDisabledUsers(now);
        PurgeResult result = new PurgeResult(
                anonymized, counts.notifications(), counts.activities(), counts.tokens(), counts.deletedComments());
        if (anonymized + counts.notifications() + counts.activities() + counts.tokens() + counts.deletedComments()
                > 0) {
            log.info("Data retention purge: {}", result);
        }
        return result;
    }
}
