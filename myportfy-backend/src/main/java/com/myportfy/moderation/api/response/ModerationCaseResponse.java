package com.myportfy.moderation.api.response;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import java.util.UUID;

/** Caso agrupado da fila, ordenado por risco. Denunciante nunca é exposto. */
public record ModerationCaseResponse(
        /**
         * Id interno, usado só pelo cursor keyset da fila: nunca
         * serializado (#1117) — quem sai da API é o {@code publicId},
         * como no {@code PostResponse}.
         */
        @JsonIgnore long id,
        UUID publicId,
        String targetType,
        UUID targetPublicId,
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
