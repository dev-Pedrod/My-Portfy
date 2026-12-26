package com.myportfy.content.application;

import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.shared.domain.InteractionException;
import java.time.LocalDateTime;

/** Cursores keyset do feed (recentes e relevância). */
final class FeedCursors {

    private FeedCursors() {}

    record FeedCursor(LocalDateTime createdAt, long id) {
        static final LocalDateTime FIRST_AT = LocalDateTime.of(9999, 12, 31, 23, 59, 59);

        static String encode(PostResponse last) {
            String raw = last.getCreatedAt() + "|" + last.getId();
            return java.util.Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }

        static FeedCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        java.util.Base64.getUrlDecoder().decode(raw), java.nio.charset.StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new FeedCursor(
                        LocalDateTime.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }

    /**
     * Cursor de relevância: asOf fixo da primeira página (a idade não
     * muda entre páginas), score e id do último post. Contador
     * mudando durante a paginação pode repetir/omitir raramente.
     */
    record RelevantCursor(java.time.LocalDateTime asOf, double score, long id) {
        static String encode(java.time.LocalDateTime asOf, FeedQueryRepository.ScoredPost last) {
            String raw = asOf + "|" + last.score() + "|" + last.post().getId();
            return java.util.Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }

        static RelevantCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        java.util.Base64.getUrlDecoder().decode(raw), java.nio.charset.StandardCharsets.UTF_8);
                String[] parts = decoded.split("\\|");
                return new RelevantCursor(
                        java.time.LocalDateTime.parse(parts[0]),
                        Double.parseDouble(parts[1]),
                        Long.parseLong(parts[2]));
            } catch (Exception e) {
                throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
