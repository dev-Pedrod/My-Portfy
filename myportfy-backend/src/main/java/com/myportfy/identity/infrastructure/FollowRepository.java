package com.myportfy.identity.infrastructure;

import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.identity.api.FollowDtos.FollowUserDto;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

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
                        "select id from _user where lower(username) = lower(:username)"
                                + " and disabled_at is null")
                .setParameter("username", username)
                .getResultList();
        return rows.isEmpty()
                ? Optional.empty()
                : Optional.of(((Number) rows.get(0)).longValue());
    }

    /**
     * Insere a relação se ainda não existir.
     *
     * @return 1 se inseriu (follow novo), 0 se já seguia
     */
    public int insert(long followerId, long followingId, Instant now) {
        return em.createNativeQuery(
                        "insert into user_follow (follower_id, following_id, created_at)"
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
                        "delete from user_follow where follower_id = :follower"
                                + " and following_id = :following")
                .setParameter("follower", followerId)
                .setParameter("following", followingId)
                .executeUpdate();
    }

    public long followerCount(long userId) {
        Number count = (Number) em.createNativeQuery(
                        "select count(*) from user_follow where following_id = :userId")
                .setParameter("userId", userId)
                .getSingleResult();
        return count.longValue();
    }

    /** Contadores + seguido-por-mim do portfólio, em 1 query. */
    public record FollowStats(long followerCount, long followingCount,
                              boolean followedByMe, boolean mutedByMe,
                              boolean blockedByMe) {
    }

    public Optional<FollowStats> stats(String username, long viewerId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select (select count(*) from user_follow f"
                                + " where f.following_id = u.id),"
                                + " (select count(*) from user_follow f"
                                + " where f.follower_id = u.id),"
                                + " case when exists (select 1 from user_follow f"
                                + " where f.follower_id = :viewer"
                                + " and f.following_id = u.id)"
                                + " then true else false end,"
                                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
                                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer")
                                + " from _user u"
                                + " where lower(u.username) = lower(:username)"
                                + " and u.disabled_at is null")
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        Object[] row = rows.get(0);
        return Optional.of(new FollowStats(
                ((Number) row[0]).longValue(),
                ((Number) row[1]).longValue(),
                Boolean.TRUE.equals(row[2]),
                Boolean.TRUE.equals(row[3]),
                Boolean.TRUE.equals(row[4])));
    }

    /** Resultado da lista: distingue usuário inexistente (404) de lista vazia. */
    public record FollowList(boolean userExists, List<FollowUserDto> items) {
    }

    /**
     * Seguidores de {@code username}, recentes primeiro, keyset
     * (created_at, follower_id) pelo índice idx_user_follow_following.
     * 1 query: o dono entra por LEFT JOIN, então usuário inexistente
     * volta sem linhas (404) e lista vazia volta com uma linha nula.
     * {@code viewerId} -1 = anônimo (followedByMe sempre falso).
     */
    public FollowList followers(String username, long viewerId,
                                Instant cursorAt, long cursorId, int limit) {
        return page(username, viewerId, cursorAt, cursorId, limit,
                "f.following_id = owner.id", "f.follower_id");
    }

    /**
     * Quem {@code username} segue, recentes primeiro, keyset
     * (created_at, following_id) pela PK (follower_id, following_id).
     * Mesma query única de {@link #followers}.
     */
    public FollowList following(String username, long viewerId,
                                Instant cursorAt, long cursorId, int limit) {
        return page(username, viewerId, cursorAt, cursorId, limit,
                "f.follower_id = owner.id", "f.following_id");
    }

    private FollowList page(String username, long viewerId,
                            Instant cursorAt, long cursorId, int limit,
                            String ownerJoin, String otherId) {
        // Subquery pagina os IDs pelo indice antes dos joins (como
        // o feed): join de usuario so para a pagina, nunca para a
        // lista inteira. Keyset em tupla usa o indice composto.
        String sql = "select u.id, u.username, u.full_name,"
                + " u.profile_pictureurl, u.gender, page.created_at,"
                + " case when mf.follower_id is null then false else true end,"
                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer")
                + " from _user owner"
                + " left join (select " + otherId + " as other_id,"
                + " f.created_at from user_follow f"
                + " join _user o2 on " + ownerJoin.replace("owner.id", "o2.id")
                + " and lower(o2.username) = lower(:username)"
                + " and o2.disabled_at is null"
                + " where (f.created_at, " + otherId + ") < (:cursorAt, :cursorId)"
                // Silenciado/bloqueado por quem olha some da lista;
                // filtro antes do limit para a pagina nao encolher.
                + " and " + BlockMuteSql.authorVisible(otherId, ":viewer")
                + " order by f.created_at desc, " + otherId + " desc"
                + " limit :limit) page on true"
                + " left join _user u on u.id = page.other_id"
                + " and u.disabled_at is null"
                + " left join user_follow mf on mf.follower_id = :viewer"
                + " and mf.following_id = u.id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " order by page.created_at desc, page.other_id desc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        List<FollowUserDto> items = rows.stream()
                .filter(row -> row[0] != null)
                .map(row -> new FollowUserDto(
                        ((Number) row[0]).longValue(),
                        (String) row[1],
                        (String) row[2],
                        (String) row[3],
                        (String) row[4],
                        Boolean.TRUE.equals(row[6]),
                        EngagementQueryRepository.toInstant(row[5]),
                        Boolean.TRUE.equals(row[7]),
                        Boolean.TRUE.equals(row[8])))
                .toList();
        return new FollowList(!rows.isEmpty(), items);
    }
}
