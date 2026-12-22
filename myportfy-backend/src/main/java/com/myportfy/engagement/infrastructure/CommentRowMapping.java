package com.myportfy.engagement.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository.CommentRow;
import jakarta.persistence.Query;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

/** Linha nativa da projeção de comentário -> registro de leitura. */
final class CommentRowMapping {

    private CommentRowMapping() {}

    @SuppressWarnings("unchecked")
    static List<CommentRow> commentRows(Query query) {
        List<Object[]> rows = query.getResultList();
        if (rows.isEmpty()) {
            return null;
        }
        return rows.stream()
                .filter(row -> row[0] != null)
                .map(CommentRowMapping::commentRow)
                .toList();
    }

    static CommentRow commentRow(Object[] row) {
        return new EngagementQueryRepository.CommentRow(
                ((Number) row[0]).longValue(),
                ((Number) row[1]).longValue(),
                row[2] == null ? null : ((Number) row[2]).longValue(),
                ((Number) row[3]).intValue(),
                (String) row[4],
                (String) row[5],
                author(row, 10, 21, 22),
                toInstant(row[6]),
                toInstant(row[7]),
                toInstant(row[8]),
                ((Number) row[18]).longValue(),
                ((Number) row[9]).intValue(),
                (String) row[19],
                FeedQueryRepository.parseReactionTypes((String) row[20]),
                row[24] == null ? 0 : ((Number) row[24]).doubleValue(),
                toInstant(row[23]));
    }

    static UserResponse author(Object[] row, int offset, int mutedIndex, int blockedIndex) {
        if (row[offset] == null) {
            return null;
        }
        UserResponse dto = new UserResponse(
                ((Number) row[offset]).longValue(),
                FeedQueryRepository.toLocalDateTime(row[offset + 1]),
                FeedQueryRepository.toLocalDateTime(row[offset + 2]),
                FeedQueryRepository.toLocalDateTime(row[offset + 3]),
                (String) row[offset + 4],
                (String) row[offset + 5],
                (String) row[offset + 6],
                row[offset + 7] == null ? null : Gender.valueOf((String) row[offset + 7]));
        dto.setMutedByMe(Boolean.TRUE.equals(row[mutedIndex]));
        dto.setBlockedByMe(Boolean.TRUE.equals(row[blockedIndex]));
        return dto;
    }

    /**
     * Colunas Instant gravadas pelo Hibernate como timestamp UTC;
     * normaliza o retorno nativo (H2 x Postgres) de volta para Instant.
     */
    static Instant toInstant(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toInstant();
        }
        LocalDateTime local = FeedQueryRepository.toLocalDateTime(value);
        return local.toInstant(ZoneOffset.UTC);
    }
}
