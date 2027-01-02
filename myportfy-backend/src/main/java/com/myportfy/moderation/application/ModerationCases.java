package com.myportfy.moderation.application;

import com.myportfy.account.domain.Role;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.moderation.infrastructure.ModerationCaseData;
import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lado do administrador sobre um caso: descartar, ocultar, remover
 * e restaurar. Cada ação resolve o caso, registra o log com o score
 * do momento, alimenta a confiança do autor e notifica.
 */
@Service
public class ModerationCases {

    private final CurrentUserProvider currentUser;
    private final ModerationCaseQueries caseQueries;
    private final ModerationMaintenanceQueries maintenanceQueries;
    private final ModerationScoreQueries scoreQueries;
    private final ModerationNotifier notifier;
    private final ModerationRisk risk;
    private final ModerationCacheEviction cacheEviction;

    public ModerationCases(
            CurrentUserProvider currentUser,
            ModerationCaseQueries caseQueries,
            ModerationMaintenanceQueries maintenanceQueries,
            ModerationScoreQueries scoreQueries,
            ModerationNotifier notifier,
            ModerationRisk risk,
            ModerationCacheEviction cacheEviction) {
        this.currentUser = currentUser;
        this.caseQueries = caseQueries;
        this.maintenanceQueries = maintenanceQueries;
        this.scoreQueries = scoreQueries;
        this.notifier = notifier;
        this.risk = risk;
        this.cacheEviction = cacheEviction;
    }

    // Escrita, como hide/remove/restore: desoculta o alvo, limpa o
    // auto-hidden, resolve o caso, registra o log e aprende a
    // confiança. O readOnly herdado da refatoração modular deixava
    // essas escritas numa transação de leitura (#510).
    // As ações não devolvem o caso (#926): a fila descartava o corpo
    // e refazia a leitura — resposta vazia, sem a query final.
    @Transactional
    public void dismiss(String caseRef, String reason) {
        long adminId = requireAdmin();
        long caseId = ModerationCaseRef.resolve(caseQueries, caseRef);
        ModerationCaseData current = openCase(caseId);
        Instant now = Instant.now();
        if (current.targetHidden()) {
            scoreQueries.unhideTarget(current.targetType(), current.targetId());
            maintenanceQueries.clearAutoHidden(caseId);
        }
        scoreQueries.resolveCase(caseId, "DISMISSED", "DISMISSED", "DISMISSED", adminId, now);
        scoreQueries.log(caseId, adminId, "DISMISS", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, false, now);
        if (current.targetHidden()) {
            notifier.notifyAuthor(current, ModerationOutcome.RESTORED);
            cacheEviction.evictPublicViews();
        }
    }

    /** Ocultar: some das listagens e do link direto para terceiros. */
    @Transactional
    public void hide(String caseRef, String reason) {
        long adminId = requireAdmin();
        long caseId = ModerationCaseRef.resolve(caseQueries, caseRef);
        ModerationCaseData current = openCase(caseId);
        Instant now = Instant.now();
        scoreQueries.hideTarget(current.targetType(), current.targetId(), now);
        scoreQueries.resolveCase(caseId, "ACTIONED", "ACTIONED", "HIDDEN", adminId, now);
        scoreQueries.log(caseId, adminId, "HIDE", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, ModerationOutcome.HIDDEN);
        cacheEviction.evictPublicViews();
    }

    /** Remover: apaga o conteúdo (post some; comentário soft-delete). */
    @Transactional
    public void remove(String caseRef, String reason) {
        long adminId = requireAdmin();
        long caseId = ModerationCaseRef.resolve(caseQueries, caseRef);
        ModerationCaseData current = openCase(caseId);
        Instant now = Instant.now();
        notifier.removeTarget(current);
        scoreQueries.resolveCase(caseId, "ACTIONED", "ACTIONED", "REMOVED", adminId, now);
        scoreQueries.log(caseId, adminId, "REMOVE", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, ModerationOutcome.REMOVED);
        cacheEviction.evictPublicViews();
    }

    /**
     * Restaurar conteúdo ocultado e fechar o caso como descartado.
     * Também vale para caso já resolvido (ex.: ocultação manual
     * ACTIONED) cujo alvo continua oculto: é o caminho de volta de
     * uma ocultação por engano, exposto na consulta de resolvidos
     * ocultos. Resolvido sem alvo oculto continua 409.
     */
    @Transactional
    public void restore(String caseRef, String reason) {
        long adminId = requireAdmin();
        long caseId = ModerationCaseRef.resolve(caseQueries, caseRef);
        ModerationCaseData current = caseQueries
                .caseDataById(caseId)
                .orElseThrow(() -> InteractionException.notFound("CASE_NOT_FOUND", "Caso não encontrado."));
        boolean open = "OPEN".equals(current.status()) || "UNDER_REVIEW".equals(current.status());
        if (!open && !current.targetHidden()) {
            throw new InteractionException(HttpStatus.CONFLICT, "CASE_ALREADY_RESOLVED", "Este caso já foi resolvido.");
        }
        Instant now = Instant.now();
        scoreQueries.unhideTarget(current.targetType(), current.targetId());
        maintenanceQueries.clearAutoHidden(caseId);
        scoreQueries.resolveCase(caseId, "DISMISSED", "DISMISSED", "RESTORED", adminId, now);
        scoreQueries.log(caseId, adminId, "RESTORE", ModerationText.sanitize(reason), current.scoreComponents(), now);
        notifier.notifyAuthor(current, ModerationOutcome.RESTORED);
        cacheEviction.evictPublicViews();
    }

    private ModerationCaseData openCase(long caseId) {
        ModerationCaseData current = caseQueries
                .caseDataById(caseId)
                .orElseThrow(() -> InteractionException.notFound("CASE_NOT_FOUND", "Caso não encontrado."));
        if (!"OPEN".equals(current.status()) && !"UNDER_REVIEW".equals(current.status())) {
            throw new InteractionException(HttpStatus.CONFLICT, "CASE_ALREADY_RESOLVED", "Este caso já foi resolvido.");
        }
        return current;
    }

    private long requireAdmin() {
        Long id = currentUser.id();
        if (id == null) {
            throw new InteractionException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        }
        if (!currentUser.hasRole(Role.ADMIN)) {
            throw InteractionException.forbidden(
                    "MODERATION_FORBIDDEN", "A fila de moderação é só para administradores.");
        }
        return id;
    }
}
