package com.myportfy.moderation.api.response;

import java.time.Instant;

/** Caso agrupado da fila, ordenado por risco. Denunciante nunca é exposto. */
public record ModerationCaseResponse(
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
        boolean targetHidden) {}
