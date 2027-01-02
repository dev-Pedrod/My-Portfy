package com.myportfy.privacy.application;

import com.myportfy.account.application.AccountRetention;
import com.myportfy.content.application.ContentRetention;
import com.myportfy.engagement.application.EngagementRetention;
import com.myportfy.notification.application.NotificationRetention;
import com.myportfy.portfolio.application.PortfolioRetention;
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
    static final Duration POST_VIEW_RETENTION = Duration.ofDays(30);
    static final Duration PORTFOLIO_VIEW_RETENTION = Duration.ofDays(60);

    /** Contagens do expurgo por prazo, sem nenhum dado eliminado. */
    public record Counts(
            int notifications, int activities, int tokens, int deletedComments, int postViews, int portfolioViews) {}

    private final AccountRetention account;
    private final EngagementRetention engagement;
    private final NotificationRetention notification;
    private final SocialRetention social;
    private final ContentRetention content;
    private final PortfolioRetention portfolio;

    public ExpiredDataPurge(
            AccountRetention account,
            EngagementRetention engagement,
            NotificationRetention notification,
            SocialRetention social,
            ContentRetention content,
            PortfolioRetention portfolio) {
        this.account = account;
        this.engagement = engagement;
        this.notification = notification;
        this.social = social;
        this.content = content;
        this.portfolio = portfolio;
    }

    public Counts purgeExpired(Instant now) {
        int notifications = notification.purgeOlderThan(now.minus(NOTIFICATION_RETENTION));
        int activities = social.purgeActivityOlderThan(now.minus(NOTIFICATION_RETENTION));
        int tokens = account.purgeConfirmationTokensOlderThan(now.minus(TOKEN_RETENTION));
        int deletedComments = engagement.purgeDeletedCommentsOlderThan(now.minus(DELETED_COMMENT_RETENTION));
        int postViews = content.purgePostViewsOfPostsOlderThan(now.minus(POST_VIEW_RETENTION));
        int portfolioViews = portfolio.consolidatePortfolioViewsOlderThan(now.minus(PORTFOLIO_VIEW_RETENTION));
        return new Counts(notifications, activities, tokens, deletedComments, postViews, portfolioViews);
    }
}
