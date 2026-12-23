package com.myportfy.privacy.application;

import com.myportfy.account.application.AccountRetention;
import com.myportfy.engagement.application.EngagementRetention;
import com.myportfy.notification.application.NotificationRetention;
import com.myportfy.social.application.SocialRetention;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;

/**
 * Expurgo por prazo dos dados vencidos: notificações e atividades
 * com mais de 180 dias, tokens de confirmação 30 dias depois de
 * expirar/confirmar e comentários apagados sem respostas removidos
 * de vez após 30 dias. Quem apaga é a porta de retenção do módulo
 * dono do dado.
 */
@Service
public class ExpiredDataPurge {

    static final Duration NOTIFICATION_RETENTION = Duration.ofDays(180);
    static final Duration TOKEN_RETENTION = Duration.ofDays(30);
    static final Duration DELETED_COMMENT_RETENTION = Duration.ofDays(30);

    /** Contagens do expurgo por prazo, sem nenhum dado eliminado. */
    public record Counts(int notifications, int activities, int tokens, int deletedComments) {}

    private final AccountRetention account;
    private final EngagementRetention engagement;
    private final NotificationRetention notification;
    private final SocialRetention social;

    public ExpiredDataPurge(
            AccountRetention account,
            EngagementRetention engagement,
            NotificationRetention notification,
            SocialRetention social) {
        this.account = account;
        this.engagement = engagement;
        this.notification = notification;
        this.social = social;
    }

    public Counts purgeExpired(Instant now) {
        int notifications = notification.purgeOlderThan(now.minus(NOTIFICATION_RETENTION));
        int activities = social.purgeActivityOlderThan(now.minus(NOTIFICATION_RETENTION));
        int tokens = account.purgeConfirmationTokensOlderThan(now.minus(TOKEN_RETENTION));
        int deletedComments = engagement.purgeDeletedCommentsOlderThan(now.minus(DELETED_COMMENT_RETENTION));
        return new Counts(notifications, activities, tokens, deletedComments);
    }
}
