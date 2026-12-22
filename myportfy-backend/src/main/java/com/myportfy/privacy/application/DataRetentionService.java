package com.myportfy.privacy.application;

import com.myportfy.account.application.AccountRetention;
import com.myportfy.authentication.application.AuthenticationRetention;
import com.myportfy.content.application.ContentRetention;
import com.myportfy.engagement.application.EngagementRetention;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.moderation.application.ModerationRetention;
import com.myportfy.notification.application.NotificationRetention;
import com.myportfy.portfolio.application.PortfolioRetention;
import com.myportfy.social.application.SocialRetention;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Retenção LGPD (docs/data-retention.md): expurgo periódico do que
 * passou do prazo, sem reter o dado eliminado no log — só contagens.
 *
 * <p>Este módulo só orquestra prazos e ordem; quem apaga é a porta de
 * retenção de cada módulo dono do dado, sem SQL atravessando
 * fronteira. Conta excluída tem 30 dias de graça para reativação;
 * depois é anonimizada (id preservado para integridade referencial
 * de comentários/reações de terceiros) e portfólio, sessões,
 * relações e imagens são removidos. Notificações/atividades vivem
 * 180 dias, tokens de confirmação 30 dias após expirar/confirmar e
 * comentário apagado sem respostas é removido de vez após 30 dias.
 */
@Service
@Slf4j
public class DataRetentionService {

    static final Duration DISABLED_GRACE = Duration.ofDays(30);
    static final Duration NOTIFICATION_RETENTION = Duration.ofDays(180);
    static final Duration TOKEN_RETENTION = Duration.ofDays(30);
    static final Duration DELETED_COMMENT_RETENTION = Duration.ofDays(30);

    private final AccountRetention account;
    private final AuthenticationRetention authentication;
    private final ContentRetention content;
    private final EngagementRetention engagement;
    private final ModerationRetention moderation;
    private final NotificationRetention notification;
    private final PortfolioRetention portfolio;
    private final SocialRetention social;
    private final ImageCleanupService imageCleanup;

    public DataRetentionService(
            AccountRetention account,
            AuthenticationRetention authentication,
            ContentRetention content,
            EngagementRetention engagement,
            ModerationRetention moderation,
            NotificationRetention notification,
            PortfolioRetention portfolio,
            SocialRetention social,
            ImageCleanupService imageCleanup) {
        this.account = account;
        this.authentication = authentication;
        this.content = content;
        this.engagement = engagement;
        this.moderation = moderation;
        this.notification = notification;
        this.portfolio = portfolio;
        this.social = social;
        this.imageCleanup = imageCleanup;
    }

    public record PurgeResult(
            int anonymizedUsers, int notifications, int activities, int tokens, int deletedComments) {}

    @Transactional
    public PurgeResult purge(Instant now) {
        int notifications = notification.purgeOlderThan(now.minus(NOTIFICATION_RETENTION));
        int activities = social.purgeActivityOlderThan(now.minus(NOTIFICATION_RETENTION));
        int tokens = account.purgeConfirmationTokensOlderThan(now.minus(TOKEN_RETENTION));
        int deletedComments = engagement.purgeDeletedCommentsOlderThan(now.minus(DELETED_COMMENT_RETENTION));
        int anonymized = anonymizeDisabledUsers(now);
        PurgeResult result = new PurgeResult(anonymized, notifications, activities, tokens, deletedComments);
        if (anonymized + notifications + activities + tokens + deletedComments > 0) {
            log.info("Data retention purge: {}", result);
        }
        return result;
    }

    private int anonymizeDisabledUsers(Instant now) {
        List<Long> ids = account.disabledUserIdsBefore(now.minus(DISABLED_GRACE));
        for (Long id : ids) {
            List<String> images = new ArrayList<>();
            images.addAll(account.profileImageUrls(id));
            images.addAll(portfolio.templateImageUrls(id));
            images.addAll(content.postImageUrls(id));
            images.addAll(engagement.commentImageUrls(id));
            images.addAll(portfolio.sectionItemImageUrls(id));

            portfolio.deletePortfolioForUser(id);
            // Posts ficam com autoria anonimizada, sem imagem;
            // comentários viram lápide sem conteúdo, fio íntegro.
            content.clearPostImagesForUser(id);
            engagement.anonymizeCommentsForUser(id, now);
            engagement.deleteReactionsForUser(id);
            moderation.deleteReputationForUser(id);
            authentication.deleteRefreshTokensForUser(id);
            account.deleteConfirmationTokensForUser(id);
            account.deleteRolesForUser(id);
            social.deleteRelationsForUser(id);
            content.deleteFavoritesForUser(id);
            social.deleteActivityForUser(id);
            notification.deleteForUser(id);
            account.anonymizeUser(id);
            // Imagens só saem do provedor após o commit e se nenhum
            // outro registro referenciar o mesmo asset.
            imageCleanup.deleteIfUnreferenced(images);
        }
        return ids.size();
    }
}
