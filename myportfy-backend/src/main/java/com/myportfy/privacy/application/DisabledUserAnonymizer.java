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
import org.springframework.stereotype.Service;

/**
 * Anonimização de conta excluída após os 30 dias de graça para
 * reativação: o id é preservado para a integridade referencial de
 * comentários/reações de terceiros, e portfólio, sessões, relações
 * e imagens são removidos — cada remoção pela porta de retenção do
 * módulo dono do dado. As imagens só saem do provedor se nenhum
 * outro registro referenciar o mesmo asset.
 */
@Service
public class DisabledUserAnonymizer {

    static final Duration DISABLED_GRACE = Duration.ofDays(30);

    private final AccountRetention account;
    private final AuthenticationRetention authentication;
    private final ContentRetention content;
    private final EngagementRetention engagement;
    private final ModerationRetention moderation;
    private final NotificationRetention notification;
    private final PortfolioRetention portfolio;
    private final SocialRetention social;
    private final ImageCleanupService imageCleanup;

    public DisabledUserAnonymizer(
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

    /** Anonimiza quem passou da graça e devolve quantos foram. */
    public int anonymizeDisabledUsers(Instant now) {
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
