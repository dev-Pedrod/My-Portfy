package com.myportfy.social.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import com.myportfy.social.infrastructure.ProfileActivityRepository.ActivityRow;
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

    static List<ActivityRow> map(List<Tuple> rows) {
        List<ActivityRow> items = new ArrayList<>();
        for (Tuple row : rows) {
            if (row.get("activity_id") == null) {
                continue;
            }
            Long postId = row.get("target_post_id") == null ? null : ((Number) row.get("target_post_id")).longValue();
            CommentResponse comment = row.get("comment_id") == null ? null : comment(row, postId);
            items.add(new ActivityRow(
                    new ActivityResponse(
                            (String) row.get("activity_type"),
                            toInstant(row.get("activity_created_at")),
                            toUuid(row.get("post_public_id")),
                            (String) row.get("post_title"),
                            (String) row.get("post_author_username"),
                            toUuid(row.get("target_user_public_id")),
                            (String) row.get("target_username"),
                            (String) row.get("target_full_name"),
                            (String) row.get("target_profile_pictureurl"),
                            null,
                            comment),
                    ((Number) row.get("activity_id")).longValue(),
                    postId));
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
        // postId interno nao sai da API (#571): a resposta usa o
        // publicId do post que a propria projecao ja traz.
        // Comentário removido não expõe autor nem conteúdo (#634),
        // como nas leituras de comentários.
        boolean deleted = row.get("comment_deleted_at") != null;
        var author = new UserResponse();
        author.setPublicId(toUuid(row.get("owner_public_id")));
        author.setUsername((String) row.get("owner_username"));
        author.setFullName((String) row.get("owner_full_name"));
        author.setProfilePictureURL((String) row.get("owner_profile_pictureurl"));
        if (row.get("owner_gender") != null) {
            author.setGender(Gender.valueOf((String) row.get("owner_gender")));
        }
        String myReaction = (String) row.get("my_reaction_type");
        return new CommentResponse(
                toUuid(row.get("comment_public_id")),
                toUuid(row.get("post_public_id")),
                toUuid(row.get("comment_parent_public_id")),
                row.get("comment_depth") == null ? 0 : ((Number) row.get("comment_depth")).intValue(),
                deleted ? null : (String) row.get("comment_content"),
                deleted ? null : (String) row.get("comment_image_url"),
                deleted ? null : author,
                toInstant(row.get("comment_created_at")),
                deleted || row.get("comment_edited_at") == null ? null : toInstant(row.get("comment_edited_at")),
                deleted,
                row.get("comment_reply_count") == null ? 0 : ((Number) row.get("comment_reply_count")).longValue(),
                deleted || row.get("comment_reaction_count") == null
                        ? 0
                        : ((Number) row.get("comment_reaction_count")).intValue(),
                !deleted && myReaction != null,
                deleted ? null : myReaction,
                List.of(),
                null,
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
