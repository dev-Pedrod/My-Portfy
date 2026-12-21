package com.myportfy.moderation.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/** Denúncia e fila de moderação. Denunciante nunca é exposto. */
public final class ModerationDtos {
    private ModerationDtos() {
    }

    public record ReportRequest(
            @NotBlank String targetType,
            @NotNull Long targetId,
            @NotBlank String reason,
            @Size(max = 1000) String details) {
    }

    /** Confirmação genérica: sem contagem, sem estado da fila. */
    public record ReportReceipt(Long id, String status) {
    }

    public record ModerationActionRequest(@Size(max = 1000) String reason) {
    }

    /** Caso agrupado da fila, ordenado por risco. */
    public record ModerationCaseDto(
            Long id,
            String targetType,
            Long targetId,
            Long targetAuthorId,
            String targetAuthorUsername,
            String status,
            double riskScore,
            String scoreComponents,
            int distinctReporters,
            String mostCommonReason,
            String snapshot,
            Instant firstReportedAt,
            Instant lastReportedAt,
            Instant slaDueAt,
            boolean slaOverdue,
            Instant autoHiddenAt,
            boolean shadowWouldHide,
            boolean targetHidden) {
    }

    public record ModerationCasePage(
            List<ModerationCaseDto> items, String nextCursor) {
    }

    public record ModerationLogDto(
            Long id, String action, String reason, String components,
            Long moderatorId, Instant createdAt) {
    }
}
