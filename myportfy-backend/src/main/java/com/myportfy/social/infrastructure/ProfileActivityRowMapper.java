package com.myportfy.social.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Converte as linhas {@link Tuple} da consulta de atividade do
 * perfil em {@link ActivityResponse}: monta o autor e o comentário
 * embutido (quando a interação é sobre um comentário) e normaliza os
 * tipos de timestamp que o driver pode devolver.
 */
final class ProfileActivityRowMapper {

    private ProfileActivityRowMapper() {}

    static List<ActivityResponse> map(List<Tuple> rows) {
        List<ActivityResponse> items = new ArrayList<>();
        for (Tuple row : rows) {
            if (row.get("activity_id") == null) {
                continue;
            }
            Long postId = row.get("target_post_id") == null ? null : ((Number) row.get("target_post_id")).longValue();
            CommentResponse comment = row.get("comment_id") == null ? null : comment(row, postId);
            items.add(new ActivityResponse(
                    ((Number) row.get("activity_id")).longValue(),
                    (String) row.get("activity_type"),
                    toInstant(row.get("activity_created_at")),
                    postId,
                    toUuid(row.get("post_public_id")),
                    (String) row.get("post_title"),
                    (String) row.get("post_author_username"),
                    row.get("target_user_id") == null ? null : ((Number) row.get("target_user_id")).longValue(),
                    (String) row.get("target_username"),
                    (String) row.get("target_full_name"),
                    (String) row.get("target_profile_pictureurl"),
                    null,
                    comment));
        }
        return items;
    }

    /** UUID da projeção nativa: Postgres devolve UUID, o H2 devolve byte[16]. */
    private static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes && bytes.length == 16) {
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

    private static CommentResponse comment(Tuple row, Long postId) {
        var author = new UserResponse();
        author.setId(((Number) row.get("owner_id")).longValue());
        author.setUsername((String) row.get("owner_username"));
        author.setFullName((String) row.get("owner_full_name"));
        author.setProfilePictureURL((String) row.get("owner_profile_pictureurl"));
        if (row.get("owner_gender") != null) {
            author.setGender(Gender.valueOf((String) row.get("owner_gender")));
        }
        String myReaction = (String) row.get("my_reaction_type");
        return new CommentResponse(
                ((Number) row.get("comment_id")).longValue(),
                postId,
                row.get("comment_parent_id") == null ? null : ((Number) row.get("comment_parent_id")).longValue(),
                row.get("comment_depth") == null ? 0 : ((Number) row.get("comment_depth")).intValue(),
                (String) row.get("comment_content"),
                (String) row.get("comment_image_url"),
                author,
                toInstant(row.get("comment_created_at")),
                row.get("comment_edited_at") == null ? null : toInstant(row.get("comment_edited_at")),
                row.get("comment_deleted_at") != null,
                row.get("comment_reply_count") == null ? 0 : ((Number) row.get("comment_reply_count")).longValue(),
                row.get("comment_reaction_count") == null ? 0 : ((Number) row.get("comment_reaction_count")).intValue(),
                myReaction != null,
                myReaction,
                List.of(),
                List.of(),
                false);
    }

    private static Instant toInstant(Object value) {
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toInstant();
        }
        if (value instanceof java.sql.Timestamp timestamp) {
            return timestamp.toInstant();
        }
        if (value instanceof LocalDateTime local) {
            return local.toInstant(java.time.ZoneOffset.UTC);
        }
        throw new IllegalStateException("Tipo de timestamp inesperado: " + value.getClass());
    }
}
