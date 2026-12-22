package com.myportfy.moderation.application;

import com.myportfy.shared.domain.InteractionException;
import java.util.Locale;
import java.util.Set;

/** Normalização e sanitização de textos da denúncia/moderação. */
final class ModerationText {

    private static final Set<String> REASONS =
            Set.of("SPAM", "HARASSMENT", "HATE", "SEXUAL", "VIOLENCE", "MISINFORMATION", "COPYRIGHT", "OTHER");

    private ModerationText() {}

    static String normalizeTargetType(String value) {
        String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
        if (!normalized.equals("POST") && !normalized.equals("COMMENT")) {
            throw InteractionException.unprocessable("REPORT_TARGET_INVALID", "Tipo de conteúdo inválido.");
        }
        return normalized;
    }

    static String normalizeReason(String value) {
        String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
        if (!REASONS.contains(normalized)) {
            throw InteractionException.unprocessable("REPORT_REASON_INVALID", "Motivo de denúncia inválido.");
        }
        return normalized;
    }

    /** Detalhe sem HTML e com teto, para snapshot/fila seguros. */
    static String sanitize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String clean = value.replaceAll("<[^>]*>", "").trim();
        return clean.isEmpty() ? null : truncate(clean, 1000);
    }

    static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    /** Cursor opaco da fila (score desc, first asc, id asc). */
}
