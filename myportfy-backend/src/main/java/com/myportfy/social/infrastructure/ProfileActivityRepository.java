package com.myportfy.social.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Repository;

/** Interações do dono do perfil em projeção keyset. */
@Repository
public class ProfileActivityRepository {

    @PersistenceContext
    private EntityManager em;

    /** Resultado distingue 404 (sem dono) de vazio/escondido. */
    public record ActivityList(boolean userExists, List<ActivityResponse> items) {}

    /**
     * Interações do dono, recentes primeiro, keyset (created_at, id)
     * pelo índice idx_user_activity_actor, com join mínimo para título
     * do post e nome do usuário alvo. Privacidade na query: desligado
     * retorna vazio para terceiros (dono continua vendo) e bloqueio
     * em qualquer direção esconde. Post excluído ou autor desativado
     * some da lista sem erro.
     */
    public ActivityList activity(String username, long viewerId, Instant cursorAt, long cursorId, int limit) {
        String inner = "select a.id from user_activity a"
                + " join _user owner on owner.id = a.actor_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " and (a.created_at < :cursorAt"
                + " or (a.created_at = :cursorAt and a.id < :cursorId))"
                + " and (owner.show_interactions = true"
                + " or owner.id = :viewer)"
                + " and " + BlockMuteSql.noBlockEitherWay("owner.id", ":viewer")
                + " and (a.target_post_id is null or exists ("
                + " select 1 from _post p where p.id = a.target_post_id"
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":viewer") + "))"
                + " and (a.target_user_id is null or exists ("
                + " select 1 from _user tu where tu.id = a.target_user_id"
                + " and tu.disabled_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("tu.id", ":viewer") + "))"
                + " order by a.created_at desc, a.id desc limit :limit";
        String sql = "select owner.id as owner_id, a.id as activity_id,"
                + " a.type as activity_type, a.created_at as activity_created_at,"
                + " a.target_post_id as target_post_id, p.title as post_title,"
                + " pa.username as post_author_username,"
                + " a.target_user_id as target_user_id, tu.username as target_username,"
                + " tu.full_name as target_full_name,"
                + " tu.profile_pictureurl as target_profile_pictureurl,"
                + " c.id as comment_id, c.content as comment_content,"
                + " c.image_url as comment_image_url, c.created_at as comment_created_at,"
                + " c.edited_at as comment_edited_at,"
                + " c.parent_id as comment_parent_id, c.depth as comment_depth,"
                + " c.reaction_count as comment_reaction_count,"
                + " (select count(*) from post_comments r where r.parent_id = c.id)"
                + " as comment_reply_count,"
                + " (select mr.type from comment_reactions mr"
                + " where mr.comment_id = c.id and mr.user_id = :viewer) as my_reaction_type,"
                + " owner.username as owner_username, owner.full_name as owner_full_name,"
                + " owner.profile_pictureurl as owner_profile_pictureurl,"
                + " owner.gender as owner_gender,"
                + " c.deleted_at as comment_deleted_at"
                + " from _user owner"
                + " left join (" + inner + ") page on true"
                + " left join user_activity a on a.id = page.id"
                + " left join _post p on p.id = a.target_post_id"
                + " left join _user pa on pa.id = p.user_id"
                + " left join _user tu on tu.id = a.target_user_id"
                + " left join post_comments c on c.id = a.target_comment_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " order by a.created_at desc, a.id desc";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return new ActivityList(false, List.of());
        }
        List<ActivityResponse> items = new ArrayList<>();
        for (Tuple row : rows) {
            if (row.get("activity_id") == null) {
                continue;
            }
            Long postId = row.get("target_post_id") == null ? null : ((Number) row.get("target_post_id")).longValue();
            CommentResponse comment = null;
            if (row.get("comment_id") != null) {
                var author = new UserResponse();
                author.setId(((Number) row.get("owner_id")).longValue());
                author.setUsername((String) row.get("owner_username"));
                author.setFullName((String) row.get("owner_full_name"));
                author.setProfilePictureURL((String) row.get("owner_profile_pictureurl"));
                if (row.get("owner_gender") != null) {
                    author.setGender(Gender.valueOf((String) row.get("owner_gender")));
                }
                String myReaction = (String) row.get("my_reaction_type");
                comment = new CommentResponse(
                        ((Number) row.get("comment_id")).longValue(),
                        postId,
                        row.get("comment_parent_id") == null
                                ? null
                                : ((Number) row.get("comment_parent_id")).longValue(),
                        row.get("comment_depth") == null ? 0 : ((Number) row.get("comment_depth")).intValue(),
                        (String) row.get("comment_content"),
                        (String) row.get("comment_image_url"),
                        author,
                        toInstant(row.get("comment_created_at")),
                        row.get("comment_edited_at") == null ? null : toInstant(row.get("comment_edited_at")),
                        row.get("comment_deleted_at") != null,
                        row.get("comment_reply_count") == null
                                ? 0
                                : ((Number) row.get("comment_reply_count")).longValue(),
                        row.get("comment_reaction_count") == null
                                ? 0
                                : ((Number) row.get("comment_reaction_count")).intValue(),
                        myReaction != null,
                        myReaction,
                        java.util.List.of(),
                        java.util.List.of(),
                        false);
            }
            items.add(new ActivityResponse(
                    ((Number) row.get("activity_id")).longValue(),
                    (String) row.get("activity_type"),
                    toInstant(row.get("activity_created_at")),
                    postId,
                    (String) row.get("post_title"),
                    (String) row.get("post_author_username"),
                    row.get("target_user_id") == null ? null : ((Number) row.get("target_user_id")).longValue(),
                    (String) row.get("target_username"),
                    (String) row.get("target_full_name"),
                    (String) row.get("target_profile_pictureurl"),
                    null,
                    comment));
        }
        return new ActivityList(true, items);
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
