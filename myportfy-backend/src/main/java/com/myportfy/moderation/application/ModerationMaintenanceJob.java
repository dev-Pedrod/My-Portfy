package com.myportfy.moderation.application;

import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Manutenção da moderação: restaura auto-ocultado em 24h sem revisão,
 * fecha caso de alvo excluído e anonimiza denúncia resolvida antiga
 * (retenção LGPD).
 */
@Component
public class ModerationMaintenanceJob {

    private final ModerationMaintenance moderation;

    public ModerationMaintenanceJob(ModerationMaintenance moderation) {
        this.moderation = moderation;
    }

    @Scheduled(
            fixedDelayString = "${moderation.maintenance-delay-ms:3600000}",
            initialDelayString = "${moderation.maintenance-initial-delay-ms:300000}")
    public void run() {
        moderation.runMaintenance(Instant.now());
    }
}
