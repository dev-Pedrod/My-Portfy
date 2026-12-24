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
    /** UUID nativo: o H2 devolve byte[16] e o Postgres, UUID/String. */
    private static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) {
                most = (most << 8) | (bytes[i] & 0xffL);
            }
            for (int i = 8; i < 16; i++) {
                least = (least << 8) | (bytes[i] & 0xffL);
            }
            return new java.util.UUID(most, least);
        }
        return java.util.UUID.fromString(value.toString());
    }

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
                toUuid(row.get("comment_public_id")),
                ((Number) row.get("comment_post_id")).longValue(),
                toUuid(row.get("comment_post_public_id")),
                row.get("comment_parent_id") == null ? null : ((Number) row.get("comment_parent_id")).longValue(),
                toUuid(row.get("comment_parent_public_id")),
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
                toInstant(row.get("comment_hidden_at")),
                (String) row.get("parent_author_username"));
    }

    /**
     * Autor pela família de aliases {@code <prefixo>_*}: id, created_at,
     * updated_at, disabled_at, username, full_name, profile_pictureurl,
     * gender, muted_by_me e blocked_by_me.
     */
    static UserResponse author(Tuple row, String prefix) {
        if (row.get(prefix + "_public_id") == null) {
            return null;
        }
        UserResponse dto = new UserResponse(
                toUuid(row.get(prefix + "_public_id")),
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
