package com.myportfy.moderation.api.response;

import java.time.Instant;

/** Caso agrupado da fila, ordenado por risco. Denunciante nunca é exposto. */
public record ModerationCaseResponse(
        Long id,
        String targetType,
        Long targetId,
        String targetAuthorUsername,
        double riskScore,
        String scoreComponents,
        int distinctReporters,
        String mostCommonReason,
        String snapshot,
        Instant firstReportedAt,
        boolean slaOverdue,
        Instant autoHiddenAt,
        boolean shadowWouldHide,
        boolean targetHidden) {}
