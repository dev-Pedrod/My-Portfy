package com.myportfy.social.infrastructure;

import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.social.api.response.FollowResponses.FollowUserResponse;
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

    /** Resultado da lista: distingue usuário inexistente (404) de lista vazia. */
    public record FollowList(boolean userExists, List<FollowUserResponse> items) {}

    /**
     * Seguidores de {@code username}, recentes primeiro, keyset
     * (created_at, follower_id) pelo índice idx_user_follow_following.
     * 1 query: o dono entra por LEFT JOIN, então usuário inexistente
     * volta sem linhas (404) e lista vazia volta com uma linha nula.
     * {@code viewerId} -1 = anônimo (followedByMe sempre falso).
     */
    public FollowList followers(String username, long viewerId, Instant cursorAt, long cursorId, int limit) {
        return page(username, viewerId, cursorAt, cursorId, limit, "f.following_id = owner.id", "f.follower_id");
    }

    /**
     * Quem {@code username} segue, recentes primeiro, keyset
     * (created_at, following_id) pela PK (follower_id, following_id).
     * Mesma query única de {@link #followers}.
     */
    public FollowList following(String username, long viewerId, Instant cursorAt, long cursorId, int limit) {
        return page(username, viewerId, cursorAt, cursorId, limit, "f.follower_id = owner.id", "f.following_id");
    }

    private FollowList page(
            String username,
            long viewerId,
            Instant cursorAt,
            long cursorId,
            int limit,
            String ownerJoin,
            String otherId) {
        // Subquery pagina os IDs pelo indice antes dos joins (como
        // o feed): join de usuario so para a pagina, nunca para a
        // lista inteira. Keyset em tupla usa o indice composto.
        String sql = "select u.public_id as user_public_id, u.id as user_id, u.username as user_username,"
                + " u.full_name as user_full_name,"
                + " u.profile_pictureurl as user_profile_pictureurl,"
                + " u.gender as user_gender, page.created_at as created_at,"
                + " case when mf.follower_id is null then false else true end as followed_by_me,"
                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + " as muted_by_me,"
                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + " as blocked_by_me"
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
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        List<FollowUserResponse> items = rows.stream()
                .filter(row -> row.get("user_public_id") != null)
                .map(row -> new FollowUserResponse(
                        toUuid(row.get("user_public_id")),
                        ((Number) row.get("user_id")).longValue(),
                        (String) row.get("user_username"),
                        (String) row.get("user_full_name"),
                        (String) row.get("user_profile_pictureurl"),
                        (String) row.get("user_gender"),
                        Boolean.TRUE.equals(row.get("followed_by_me")),
                        EngagementQueryRepository.toInstant(row.get("created_at")),
                        Boolean.TRUE.equals(row.get("muted_by_me")),
                        Boolean.TRUE.equals(row.get("blocked_by_me"))))
                .toList();
        return new FollowList(!rows.isEmpty(), items);
    }
}
