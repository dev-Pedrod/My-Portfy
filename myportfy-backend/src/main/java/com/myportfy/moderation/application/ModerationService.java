package com.myportfy.moderation.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.moderation.api.request.ReportRequest;
import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.moderation.api.response.ReportReceipt;
import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationRepository;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Denúncia e ações de moderação (fila, risco e manutenção em colaboradores). */
@Service
public class ModerationService {

    private static final Set<String> REASONS =
            Set.of("SPAM", "HARASSMENT", "HATE", "SEXUAL", "VIOLENCE", "MISINFORMATION", "COPYRIGHT", "OTHER");

    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final ModerationRepository moderation;
    private final ModerationCaseQueries caseQueries;
    private final ModerationMaintenanceQueries maintenanceQueries;
    private final ModerationScoreQueries scoreQueries;
    private final ModerationProperties properties;
    private final ModerationNotifier notifier;
    private final DistributedCache cache;
    private final ModerationRisk risk;

    public ModerationService(
            ConfirmedUser confirmedUser,
            CurrentUserProvider currentUser,
            ModerationRepository moderation,
            ModerationCaseQueries caseQueries,
            ModerationMaintenanceQueries maintenanceQueries,
            ModerationScoreQueries scoreQueries,
            ModerationProperties properties,
            ModerationNotifier notifier,
            DistributedCache cache,
            ModerationRisk risk) {
        this.confirmedUser = confirmedUser;
        this.currentUser = currentUser;
        this.moderation = moderation;
        this.caseQueries = caseQueries;
        this.maintenanceQueries = maintenanceQueries;
        this.scoreQueries = scoreQueries;
        this.properties = properties;
        this.notifier = notifier;
        this.cache = cache;
        this.risk = risk;
    }

    @Transactional
    public ReportReceipt report(ReportRequest request) {
        User reporter = confirmedUser.require();
        String targetType = ModerationText.normalizeTargetType(request.targetType());
        String reason = ModerationText.normalizeReason(request.reason());
        String details = ModerationText.sanitize(request.details());
        long targetId = request.targetId();
        ModerationRepository.Target target = ("POST".equals(targetType)
                        ? moderation.postTarget(targetId)
                        : moderation.commentTarget(targetId))
                .orElseThrow(() -> InteractionException.notFound("TARGET_NOT_FOUND", "Conteúdo não encontrado."));
        if (target.authorId() == reporter.getId()) {
            throw InteractionException.unprocessable(
                    "CANNOT_REPORT_OWN_CONTENT", "Você não pode denunciar o próprio conteúdo.");
        }
        // Denúncia repetida é idempotente: mesma resposta da primeira,
        // sem revelar estado interno nem distinguir nova de repetida.
        var existing = moderation.openReportId(reporter.getId(), targetType, targetId);
        if (existing.isPresent()) {
            return new ReportReceipt(existing.get(), "OPEN");
        }
        Instant now = Instant.now();
        long caseId = moderation
                .openCaseId(targetType, targetId)
                .orElseGet(() -> moderation.insertCase(targetType, targetId, target.authorId(), now));
        long reportId;
        try {
            reportId = moderation.insertReport(
                    reporter.getId(),
                    caseId,
                    targetType,
                    targetId,
                    target.authorId(),
                    reason,
                    details,
                    ModerationText.truncate(target.snapshot(), 4000),
                    now);
        } catch (DataIntegrityViolationException e) {
            // Corrida com a mesma denúncia: devolve a existente.
            return moderation
                    .openReportId(reporter.getId(), targetType, targetId)
                    .map(id -> new ReportReceipt(id, "OPEN"))
                    .orElseThrow(() -> e);
        }
        risk.recalculate(caseId, targetType, targetId, target.authorId(), now);
        return new ReportReceipt(reportId, "OPEN");
    }

    /** Retirada pelo denunciante; caso sem denúncias abertas fecha. */
    @Transactional
    public void withdraw(long reportId) {
        User reporter = confirmedUser.require();
        Instant now = Instant.now();
        int updated = maintenanceQueries.withdrawReport(reportId, reporter.getId(), now);
        if (updated == 0) {
            throw InteractionException.notFound("REPORT_NOT_FOUND", "Denúncia não encontrada.");
        }
        maintenanceQueries.reportCaseId(reportId).ifPresent(caseId -> {
            if (maintenanceQueries.openReportsInCase(caseId) == 0) {
                // Caso auto-ocultado sem denúncia aberta não pode
                // ficar oculto para sempre: restaura e notifica.
                caseQueries
                        .caseById(caseId, now)
                        .filter(ModerationCaseResponse::targetHidden)
                        .ifPresent(current -> {
                            scoreQueries.unhideTarget(current.targetType(), current.targetId());
                            maintenanceQueries.clearAutoHidden(caseId);
                            notifier.notifyAuthor(current, false);
                            evictFeed();
                        });
                maintenanceQueries.closeCaseWithdrawn(caseId, now);
            }
        });
    }

    @Transactional(readOnly = true)
    public ModerationCaseResponse dismiss(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseResponse current = openCase(caseId);
        Instant now = Instant.now();
        if (current.targetHidden()) {
            scoreQueries.unhideTarget(current.targetType(), current.targetId());
            maintenanceQueries.clearAutoHidden(caseId);
        }
        scoreQueries.resolveCase(caseId, "DISMISSED", "DISMISSED", "DISMISSED", adminId, now);
        scoreQueries.log(caseId, adminId, "DISMISS", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, false, now);
        if (current.targetHidden()) {
            notifier.notifyAuthor(current, false);
            evictFeed();
        }
        return caseQueries.caseById(caseId, now).orElseThrow();
    }

    /** Ocultar: some das listagens e do link direto para terceiros. */
    @Transactional
    public ModerationCaseResponse hide(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseResponse current = openCase(caseId);
        Instant now = Instant.now();
        scoreQueries.hideTarget(current.targetType(), current.targetId(), now);
        scoreQueries.resolveCase(caseId, "ACTIONED", "ACTIONED", "HIDDEN", adminId, now);
        scoreQueries.log(caseId, adminId, "HIDE", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, true);
        evictFeed();
        return caseQueries.caseById(caseId, now).orElseThrow();
    }

    /** Remover: apaga o conteúdo (post some; comentário soft-delete). */
    @Transactional
    public ModerationCaseResponse remove(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseResponse current = openCase(caseId);
        Instant now = Instant.now();
        notifier.removeTarget(current);
        scoreQueries.resolveCase(caseId, "ACTIONED", "ACTIONED", "REMOVED", adminId, now);
        scoreQueries.log(caseId, adminId, "REMOVE", ModerationText.sanitize(reason), current.scoreComponents(), now);
        risk.learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, true);
        evictFeed();
        return caseQueries.caseById(caseId, now).orElseThrow();
    }

    /**
     * Restaurar conteúdo ocultado e fechar o caso como descartado.
     * Também vale para caso já resolvido (ex.: ocultação manual
     * ACTIONED) cujo alvo continua oculto: é o caminho de volta de
     * uma ocultação por engano, exposto na consulta de resolvidos
     * ocultos. Resolvido sem alvo oculto continua 409.
     */
    @Transactional
    public ModerationCaseResponse restore(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseResponse current = caseQueries
                .caseById(caseId, Instant.now())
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
        notifier.notifyAuthor(current, false);
        evictFeed();
        return caseQueries.caseById(caseId, now).orElseThrow();
    }

    /**
     * Restauração automática em 24h sem revisão + fechamento de alvo
     * excluído + retenção LGPD. Chamado pelo job; testável direto.
     */
    private ModerationCaseResponse openCase(long caseId) {
        ModerationCaseResponse current = caseQueries
                .caseById(caseId, Instant.now())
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

    private void evictFeed() {
        cache.evictByPrefix("content:feed:public:");
        // Post moderado também sai do portfólio público cacheado:
        // sem isso, ele seguia visível na seção POSTS até o TTL.
        cache.evictByPrefix("portfolio:public:");
    }
}
