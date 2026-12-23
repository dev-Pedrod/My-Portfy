package com.myportfy.social.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/**
 * Seguir/deixar de seguir e listas em SQL nativo por IDs: escrita
 * idempotente sem carregar entidade, leitura em projeção DTO com
 * keyset (created_at, id) sem COUNT e sem OFFSET.
 *
 * <p>Orçamentos: listas 1 query; escrita 1 statement (+1 de contagem
 * para a resposta); estatísticas do portfólio 1 query.</p>
 */
@Repository
public class FollowRepository {

    @PersistenceContext
    private EntityManager em;

    /** Id do usuário ativo pelo username (case-insensitive), 1 query. */
    public Optional<Long> findActiveUserId(String username) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery(
                        "select id from _user where lower(username) = lower(:username)" + " and disabled_at is null")
                .setParameter("username", username)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(((Number) rows.get(0)).longValue());
    }

    /**
     * Insere a relação se ainda não existir.
     *
     * @return 1 se inseriu (follow novo), 0 se já seguia
     */
    public int insert(long followerId, long followingId, Instant now) {
        return em.createNativeQuery("insert into user_follow (follower_id, following_id, created_at)"
                        + " values (:follower, :following, :now)"
                        + " on conflict do nothing")
                .setParameter("follower", followerId)
                .setParameter("following", followingId)
                .setParameter("now", now)
                .executeUpdate();
    }

    /** Remove a relação se existir; idempotente. */
    public int delete(long followerId, long followingId) {
        return em.createNativeQuery(
                        "delete from user_follow where follower_id = :follower" + " and following_id = :following")
                .setParameter("follower", followerId)
                .setParameter("following", followingId)
                .executeUpdate();
    }

    public long followerCount(long userId) {
        Number count = (Number) em.createNativeQuery("select count(*) from user_follow where following_id = :userId")
                .setParameter("userId", userId)
                .getSingleResult();
        return count.longValue();
    }

    /** Contadores + seguido-por-mim do portfólio, em 1 query. */
    public record FollowStats(
            long followerCount, long followingCount, boolean followedByMe, boolean mutedByMe, boolean blockedByMe) {}

    public Optional<FollowStats> stats(String username, long viewerId) {
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select (select count(*) from user_follow f"
                                + " where f.following_id = u.id) as follower_count,"
                                + " (select count(*) from user_follow f"
                                + " where f.follower_id = u.id) as following_count,"
                                + " case when exists (select 1 from user_follow f"
                                + " where f.follower_id = :viewer"
                                + " and f.following_id = u.id)"
                                + " then true else false end as followed_by_me,"
                                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + " as muted_by_me,"
                                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + " as blocked_by_me"
                                + " from _user u"
                                + " where lower(u.username) = lower(:username)"
                                + " and u.disabled_at is null",
                        Tuple.class)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        Tuple row = rows.get(0);
        return Optional.of(new FollowStats(
                ((Number) row.get("follower_count")).longValue(),
                ((Number) row.get("following_count")).longValue(),
                Boolean.TRUE.equals(row.get("followed_by_me")),
                Boolean.TRUE.equals(row.get("muted_by_me")),
                Boolean.TRUE.equals(row.get("blocked_by_me"))));
    }
}
