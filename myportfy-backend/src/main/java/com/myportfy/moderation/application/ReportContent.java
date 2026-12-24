package com.myportfy.moderation.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.moderation.api.request.ReportRequest;
import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.moderation.api.response.ReportReceipt;
import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationRepository;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lado de quem denuncia: abrir denúncia (idempotente, com abertura
 * ou reaproveitamento do caso e recálculo de risco) e retirar a
 * própria denúncia (caso que esvazia fecha, restaurando o alvo
 * auto-ocultado).
 */
@Service
public class ReportContent {

    private final ConfirmedUser confirmedUser;
    private final ModerationRepository moderation;
    private final ModerationCaseQueries caseQueries;
    private final ModerationMaintenanceQueries maintenanceQueries;
    private final ModerationScoreQueries scoreQueries;
    private final ModerationNotifier notifier;
    private final ModerationRisk risk;
    private final ModerationCacheEviction cacheEviction;

    public ReportContent(
            ConfirmedUser confirmedUser,
            ModerationRepository moderation,
            ModerationCaseQueries caseQueries,
            ModerationMaintenanceQueries maintenanceQueries,
            ModerationScoreQueries scoreQueries,
            ModerationNotifier notifier,
            ModerationRisk risk,
            ModerationCacheEviction cacheEviction) {
        this.confirmedUser = confirmedUser;
        this.moderation = moderation;
        this.caseQueries = caseQueries;
        this.maintenanceQueries = maintenanceQueries;
        this.scoreQueries = scoreQueries;
        this.notifier = notifier;
        this.risk = risk;
        this.cacheEviction = cacheEviction;
    }

    /** Post e comentário são denunciados pelo publicId (#569/#571). */
    private long resolveTargetId(ReportRequest request, String targetType) {
        if ("POST".equals(targetType) && request.targetPublicId() != null) {
            return moderation
                    .postIdByPublicId(request.targetPublicId())
                    .orElseThrow(() -> InteractionException.notFound("TARGET_NOT_FOUND", "Conteúdo não encontrado."));
        }
        if ("COMMENT".equals(targetType) && request.targetPublicId() != null) {
            return moderation
                    .commentIdByPublicId(request.targetPublicId())
                    .orElseThrow(() -> InteractionException.notFound("TARGET_NOT_FOUND", "Conteúdo não encontrado."));
        }
        if (request.targetId() == null) {
            throw InteractionException.notFound("TARGET_NOT_FOUND", "Conteúdo não encontrado.");
        }
        return request.targetId();
    }

    @Transactional
    public ReportReceipt report(ReportRequest request) {
        User reporter = confirmedUser.require();
        String targetType = ModerationText.normalizeTargetType(request.targetType());
        String reason = ModerationText.normalizeReason(request.reason());
        String details = ModerationText.sanitize(request.details());
        long targetId = resolveTargetId(request, targetType);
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
                            cacheEviction.evictPublicViews();
                        });
                maintenanceQueries.closeCaseWithdrawn(caseId, now);
            }
        });
    }
}
