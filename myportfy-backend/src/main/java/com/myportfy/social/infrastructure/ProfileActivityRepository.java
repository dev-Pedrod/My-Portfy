package com.myportfy.social.infrastructure;

import com.myportfy.social.api.response.UserProfileResponses.ActivityResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Repository;

/** Interações do dono do perfil em projeção keyset. */
@Repository
public class ProfileActivityRepository {

    @PersistenceContext
    private EntityManager em;

    /** Resultado distingue 404 (sem dono) de vazio/escondido. */
    public record ActivityList(boolean userExists, List<ActivityRow> items) {}

    /**
     * Linha interna da atividade: a resposta pública (sem ids
     * sequenciais, #598) mais os ids internos que o serviço usa para
     * o cursor opaco e para carregar os posts em lote — nunca saem
     * na resposta.
     */
    public record ActivityRow(ActivityResponse response, long activityId, Long postId) {}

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
                + " and (a.target_comment_id is null or exists ("
                + " select 1 from post_comments c where c.id = a.target_comment_id"
                + " and (c.hidden_at is null or c.author_id = :viewer)))"
                + " and (a.target_user_id is null or exists ("
                + " select 1 from _user tu where tu.id = a.target_user_id"
                + " and tu.disabled_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("tu.id", ":viewer") + "))"
                + " order by a.created_at desc, a.id desc limit :limit";
        String sql = "select owner.public_id as owner_public_id, a.id as activity_id,"
                + " a.type as activity_type, a.created_at as activity_created_at,"
                + " a.target_post_id as target_post_id, p.public_id as post_public_id, p.title as post_title,"
                + " pa.username as post_author_username,"
                + " tu.public_id as target_user_public_id, tu.username as target_username,"
                + " tu.full_name as target_full_name,"
                + " tu.profile_pictureurl as target_profile_pictureurl,"
                + " c.id as comment_id, c.public_id as comment_public_id, c.content as comment_content,"
                + " c.image_url as comment_image_url, c.created_at as comment_created_at,"
                + " c.edited_at as comment_edited_at,"
                + " c.parent_id as comment_parent_id, pc.public_id as comment_parent_public_id,"
                + " c.depth as comment_depth,"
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
                + " left join _user pa on pa.id = p.user_id and pa.disabled_at is null"
                + " left join _user tu on tu.id = a.target_user_id"
                + " left join post_comments c on c.id = a.target_comment_id"
                + " left join post_comments pc on pc.id = c.parent_id"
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
        return new ActivityList(true, ProfileActivityRowMapper.map(rows));
    }
}
