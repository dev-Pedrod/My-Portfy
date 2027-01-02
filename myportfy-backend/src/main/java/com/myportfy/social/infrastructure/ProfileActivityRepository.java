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
     *
     * <p>Agrupamento por post (#1062): as linhas visíveis (os mesmos
     * filtros de privacidade de sempre, por linha) são agrupadas por
     * {@code target_post_id} — um item por post, representado pela
     * ação mais antiga do dono naquele post (tipo e horário dela) e
     * com o comentário mais recente dele no mesmo post, quando houver.
     * Seguir (sem post) continua um item por linha. O cursor pagina
     * sobre (created_at, id) da ação representante, então página e
     * total contam posts, não ações.
     *
     * <p>O representante de cada post é escolhido por anti-join
     * ({@code not exists} de ação mais antiga no mesmo post) e o
     * comentário mais recente por subquery escalar correlacionada,
     * com a projeção de linhas visíveis repetida como tabela
     * derivada em cada referência: window function, {@code union} e
     * referências repetidas ao mesmo CTE se mostraram instáveis no
     * H2 dos testes (linha do grupo sumia de forma intermitente).
     */
    public ActivityList activity(String username, long viewerId, Instant cursorAt, long cursorId, int limit) {
        String visible = "select a.id, a.type, a.created_at, a.target_post_id,"
                + " a.target_user_id, a.target_comment_id"
                + " from user_activity a"
                + " join _user owner on owner.id = a.actor_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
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
                + " and " + BlockMuteSql.noBlockEitherWay("tu.id", ":viewer") + "))";
        String grouped = "select v.id as first_id, v.created_at as sort_at, v.id as sort_id,"
                + " coalesce((select lc.target_comment_id from (" + visible + ") lc"
                + " where lc.target_post_id = v.target_post_id"
                + " and lc.type = 'COMMENT'"
                + " order by lc.created_at desc, lc.id desc limit 1),"
                + " v.target_comment_id) as latest_comment_id"
                + " from (" + visible + ") v"
                + " where v.target_post_id is null"
                + " or not exists (select 1 from (" + visible + ") e"
                + " where e.target_post_id = v.target_post_id"
                + " and (e.created_at < v.created_at"
                + " or (e.created_at = v.created_at and e.id < v.id)))";
        String inner = "with activity_page as (select g.first_id, g.latest_comment_id"
                + " from (" + grouped + ") g"
                + " where (g.sort_at < :cursorAt"
                + " or (g.sort_at = :cursorAt and g.sort_id < :cursorId))"
                + " order by g.sort_at desc, g.sort_id desc limit :limit)";
        String sql = inner + " select a.id as activity_id,"
                + " a.type as activity_type, a.created_at as activity_created_at,"
                + " a.target_post_id as target_post_id, p.public_id as post_public_id, p.title as post_title,"
                + " tu.username as target_username,"
                + " tu.full_name as target_full_name,"
                + " c.id as comment_id, c.public_id as comment_public_id, c.content as comment_content,"
                + " c.image_url as comment_image_url, c.created_at as comment_created_at,"
                + " c.reaction_count as comment_reaction_count,"
                + " (select count(*) from post_comments r where r.parent_id = c.id)"
                + " as comment_reply_count,"
                + " (select mr.type from comment_reactions mr"
                + " where mr.comment_id = c.id and mr.user_id = :viewer) as my_reaction_type,"
                + " owner.username as owner_username, owner.full_name as owner_full_name,"
                + " owner.profile_pictureurl as owner_profile_pictureurl,"
                + " owner.gender as owner_gender,"
                + " owner.avatar_choice as owner_avatar_choice,"
                + " c.deleted_at as comment_deleted_at"
                + " from _user owner"
                + " left join activity_page on true"
                + " left join user_activity a on a.id = activity_page.first_id"
                + " left join _post p on p.id = a.target_post_id"
                + " left join _user tu on tu.id = a.target_user_id"
                + " left join post_comments c on c.id = activity_page.latest_comment_id"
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
