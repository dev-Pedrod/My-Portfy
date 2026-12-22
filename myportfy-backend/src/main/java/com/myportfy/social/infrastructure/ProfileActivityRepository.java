package com.myportfy.social.infrastructure;

import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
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
                + " and p.hidden_at is null))"
                + " and (a.target_user_id is null or exists ("
                + " select 1 from _user tu where tu.id = a.target_user_id"
                + " and tu.disabled_at is null))"
                + " order by a.created_at desc, a.id desc limit :limit";
        String sql = "select owner.id, a.id, a.type, a.created_at,"
                + " a.target_post_id, p.title, pa.username,"
                + " a.target_user_id, tu.username, tu.full_name,"
                + " tu.profile_pictureurl,"
                + " c.id, c.content, c.image_url, c.created_at, c.edited_at,"
                + " c.parent_id, c.depth, c.reaction_count,"
                + " (select count(*) from post_comments r where r.parent_id = c.id),"
                + " (select mr.type from comment_reactions mr"
                + " where mr.comment_id = c.id and mr.user_id = :viewer),"
                + " owner.username, owner.full_name, owner.profile_pictureurl, owner.gender,"
                + " c.deleted_at"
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
        List<Object[]> rows = em.createNativeQuery(sql)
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
        for (Object[] row : rows) {
            if (row[1] == null) {
                continue;
            }
            Long postId = row[4] == null ? null : ((Number) row[4]).longValue();
            com.myportfy.engagement.api.response.CommentResponse comment = null;
            if (row[11] != null) {
                var author = new com.myportfy.account.api.response.UserResponse();
                author.setId(((Number) row[0]).longValue());
                author.setUsername((String) row[21]);
                author.setFullName((String) row[22]);
                author.setProfilePictureURL((String) row[23]);
                if (row[24] != null) {
                    author.setGender(com.myportfy.account.domain.Gender.valueOf((String) row[24]));
                }
                String myReaction = (String) row[20];
                comment = new com.myportfy.engagement.api.response.CommentResponse(
                        ((Number) row[11]).longValue(),
                        postId,
                        row[16] == null ? null : ((Number) row[16]).longValue(),
                        row[17] == null ? 0 : ((Number) row[17]).intValue(),
                        (String) row[12],
                        (String) row[13],
                        author,
                        toInstant(row[14]),
                        row[15] == null ? null : toInstant(row[15]),
                        row[25] != null,
                        row[19] == null ? 0 : ((Number) row[19]).longValue(),
                        row[18] == null ? 0 : ((Number) row[18]).intValue(),
                        myReaction != null,
                        myReaction,
                        java.util.List.of(),
                        java.util.List.of(),
                        false);
            }
            items.add(new ActivityResponse(
                    ((Number) row[1]).longValue(),
                    (String) row[2],
                    toInstant(row[3]),
                    postId,
                    (String) row[5],
                    (String) row[6],
                    row[7] == null ? null : ((Number) row[7]).longValue(),
                    (String) row[8],
                    (String) row[9],
                    (String) row[10],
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
