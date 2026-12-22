package com.myportfy.engagement.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository.CommentRow;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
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
        List<Tuple> rows = query.getResultList();
        if (rows.isEmpty()) {
            return null;
        }
        return rows.stream()
                .filter(row -> row.get("comment_id") != null)
                .map(CommentRowMapping::commentRow)
                .toList();
    }

    static CommentRow commentRow(Tuple row) {
        return new EngagementQueryRepository.CommentRow(
                ((Number) row.get("comment_id")).longValue(),
                ((Number) row.get("comment_post_id")).longValue(),
                row.get("comment_parent_id") == null ? null : ((Number) row.get("comment_parent_id")).longValue(),
                ((Number) row.get("comment_depth")).intValue(),
                (String) row.get("comment_content"),
                (String) row.get("comment_image_url"),
                author(row, "author"),
                toInstant(row.get("comment_created_at")),
                toInstant(row.get("comment_edited_at")),
                toInstant(row.get("comment_deleted_at")),
                ((Number) row.get("reply_count")).longValue(),
                ((Number) row.get("comment_reaction_count")).intValue(),
                (String) row.get("my_reaction_type"),
                FeedQueryRepository.parseReactionTypes((String) row.get("reaction_types")),
                row.get("comment_score") == null ? 0 : ((Number) row.get("comment_score")).doubleValue(),
                toInstant(row.get("comment_hidden_at")));
    }

    /**
     * Autor pela família de aliases {@code <prefixo>_*}: id, created_at,
     * updated_at, disabled_at, username, full_name, profile_pictureurl,
     * gender, muted_by_me e blocked_by_me.
     */
    static UserResponse author(Tuple row, String prefix) {
        if (row.get(prefix + "_id") == null) {
            return null;
        }
        UserResponse dto = new UserResponse(
                ((Number) row.get(prefix + "_id")).longValue(),
                FeedQueryRepository.toLocalDateTime(row.get(prefix + "_created_at")),
                FeedQueryRepository.toLocalDateTime(row.get(prefix + "_updated_at")),
                FeedQueryRepository.toLocalDateTime(row.get(prefix + "_disabled_at")),
                (String) row.get(prefix + "_username"),
                (String) row.get(prefix + "_full_name"),
                (String) row.get(prefix + "_profile_pictureurl"),
                row.get(prefix + "_gender") == null ? null : Gender.valueOf((String) row.get(prefix + "_gender")));
        dto.setMutedByMe(Boolean.TRUE.equals(row.get(prefix + "_muted_by_me")));
        dto.setBlockedByMe(Boolean.TRUE.equals(row.get(prefix + "_blocked_by_me")));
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
