package com.myportfy.authentication.application;

import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Limpeza periodica dos refresh tokens mortos (expirados, substituidos
 * ou revogados alem da retencao). Sem isso a tabela cresce uma linha a
 * cada rotacao, para sempre. Uma query de delete a cada 6 horas e leve
 * para o free tier e tira a escrita do caminho de login.
 */
@Component
public class RefreshTokenCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenCleanupJob.class);

    private final RefreshTokenService refreshTokens;

    public RefreshTokenCleanupJob(RefreshTokenService refreshTokens) {
        this.refreshTokens = refreshTokens;
    }

    @Scheduled(
            fixedDelayString = "${auth.refresh-cleanup-delay-ms:21600000}",
            initialDelayString = "${auth.refresh-cleanup-initial-delay-ms:300000}")
    public void cleanUp() {
        int removed = refreshTokens.cleanUpDeadTokens(LocalDateTime.now());
        if (removed > 0) {
            log.info("Refresh token cleanup removed {} dead tokens", removed);
        }
    }
}
