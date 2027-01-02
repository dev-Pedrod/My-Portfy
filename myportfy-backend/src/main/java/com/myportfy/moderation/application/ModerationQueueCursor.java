package com.myportfy.moderation.application;

import com.myportfy.moderation.api.response.ModerationCaseResponse;
import com.myportfy.shared.domain.InteractionException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

/** Cursor keyset da fila de moderação. */
final class ModerationQueueCursor {

    private ModerationQueueCursor() {}

    record QueueCursor(double score, Instant first, long id) {
        static String encode(ModerationCaseResponse last) {
            String raw = last.riskScore() + "|" + last.firstReportedAt() + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static QueueCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                String[] parts = decoded.split("\\|");
                return new QueueCursor(Double.parseDouble(parts[0]), Instant.parse(parts[1]), Long.parseLong(parts[2]));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
