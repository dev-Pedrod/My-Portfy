package com.myportfy.moderation.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.moderation.api.request.ReportRequest;
import com.myportfy.moderation.api.response.MyReportResponse;
import com.myportfy.moderation.infrastructure.ModerationCaseData;
import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationRepository;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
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
        throw InteractionException.notFound("TARGET_NOT_FOUND", "Conteúdo não encontrado.");
    }

    @Transactional
    public void report(ReportRequest request) {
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
        // Denúncia repetida é idempotente: mesmo efeito da primeira,
        // sem revelar estado interno nem distinguir nova de repetida.
        var existing = moderation.openReportId(reporter.getId(), targetType, targetId);
        if (existing.isPresent()) {
            return;
        }
        Instant now = Instant.now();
        long caseId = moderation
                .openCaseId(targetType, targetId)
                .orElseGet(() -> moderation.insertCase(targetType, targetId, target.authorId(), now));
        try {
            moderation.insertReport(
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
            // Corrida com a mesma denúncia: a existente já vale.
            if (moderation.openReportId(reporter.getId(), targetType, targetId).isEmpty()) {
                throw e;
            }
            return;
        }
        risk.recalculate(caseId, targetType, targetId, target.authorId(), now);
    }

    /**
     * Retirada pelo denunciante endereçada pelo publicId (#757);
     * caso sem denúncias abertas fecha. Referência que não é UUID,
     * ou UUID sem denúncia, responde o mesmo 404 — id sequencial
     * não endereça mais denúncia nenhuma.
     */
    @Transactional
    public void withdraw(String reportRef) {
        User reporter = confirmedUser.require();
        long reportId = parsePublicId(reportRef)
                .flatMap(moderation::reportIdByPublicId)
                .orElseThrow(() -> InteractionException.notFound("REPORT_NOT_FOUND", "Denúncia não encontrada."));
        withdrawResolved(reportId, reporter);
    }

    /** As denúncias do próprio usuário, para a tela de Configurações (#757). */
    @Transactional(readOnly = true)
    public List<MyReportResponse> myReports() {
        User reporter = confirmedUser.require();
        return moderation.myReports(reporter.getId());
    }

    private static Optional<UUID> parsePublicId(String ref) {
        if (ref == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(ref));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    private void withdrawResolved(long reportId, User reporter) {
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
                        .caseDataById(caseId)
                        .filter(ModerationCaseData::targetHidden)
                        .ifPresent(current -> {
                            scoreQueries.unhideTarget(current.targetType(), current.targetId());
                            maintenanceQueries.clearAutoHidden(caseId);
                            notifier.notifyAuthor(current, ModerationOutcome.RESTORED);
                            cacheEviction.evictPublicViews();
                        });
                maintenanceQueries.closeCaseWithdrawn(caseId, now);
            }
        });
    }
}
