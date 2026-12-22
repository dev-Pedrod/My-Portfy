package com.myportfy.social.infrastructure;

import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/**
 * Perfil público social em SQL nativo de projeção, sem entidade nem
 * N+1. Orçamentos: cabeçalho 1 query, posts 1 query, interações
 * 1 query (o endpoint do perfil soma cabeçalho + posts recentes = 2).
 * Paginação keyset sem COUNT e sem OFFSET; o dono entra por LEFT
 * JOIN para distinguir usuário inexistente (404) de lista vazia ou
 * escondida por bloqueio/privacidade, tudo na mesma query.
 */
@Repository
public class UserProfileRepository {

    @PersistenceContext
    private EntityManager em;

    /** Cabeçalho sem os posts recentes (montados pelo service). */
    public record ProfileHeader(
            Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            String headline,
            long followerCount,
            long followingCount,
            long postCount,
            boolean followedByMe,
            boolean mutedByMe,
            boolean blockedByMe,
            boolean postsVisible,
            boolean showInteractions) {}

    /** 1 query: usuário + biografia do perfil + contadores + estados. */
    public Optional<ProfileHeader> header(String username, long viewerId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select u.id, u.username, u.full_name,"
                        + " u.profile_pictureurl, u.gender, u.biography,"
                        + " (select count(*) from user_follow f"
                        + " where f.following_id = u.id),"
                        + " (select count(*) from user_follow f"
                        + " where f.follower_id = u.id),"
                        + " (select count(*) from _post p"
                        + " where p.user_id = u.id"
                        + " and (p.hidden_at is null"
                        + " or u.id = :viewer)),"
                        + " case when exists (select 1 from user_follow f"
                        + " where f.follower_id = :viewer"
                        + " and f.following_id = u.id)"
                        + " then true else false end,"
                        + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + ","
                        + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + ","
                        + " case when " + BlockMuteSql.noBlockEitherWay("u.id", ":viewer")
                        + " then true else false end,"
                        + " u.show_interactions"
                        + " from _user u"
                        + " left join _template t on t.owner_id = u.id"
                        + " where lower(u.username) = lower(:username)"
                        + " and u.disabled_at is null")
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        Object[] row = rows.get(0);
        return Optional.of(new ProfileHeader(
                ((Number) row[0]).longValue(),
                (String) row[1],
                (String) row[2],
                (String) row[3],
                (String) row[4],
                (String) row[5],
                ((Number) row[6]).longValue(),
                ((Number) row[7]).longValue(),
                ((Number) row[8]).longValue(),
                Boolean.TRUE.equals(row[9]),
                Boolean.TRUE.equals(row[10]),
                Boolean.TRUE.equals(row[11]),
                Boolean.TRUE.equals(row[12]),
                Boolean.TRUE.equals(row[13])));
    }

    /** Resultado distingue 404 (sem dono) de vazio/escondido. */
    public record PostList(boolean userExists, List<PostResponse> items) {}

    /**
     * Posts do dono, recentes primeiro, keyset (created_at, id) pelo
     * índice idx_post_user_created_at_id. Bloqueio em qualquer direção
     * esconde a lista (silenciado vê tudo ao entrar direto); a mesma
     * projeção do feed traz autor, categorias e minha reação.
     */
    public PostList posts(String username, long viewerId, LocalDateTime cursorAt, long cursorId, int limit) {
        String inner = "select p.id from _post p"
                + " join _user owner on owner.id = p.user_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " and (p.created_at < :cursorAt"
                + " or (p.created_at = :cursorAt and p.id < :cursorId))"
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":viewer")
                + " order by p.created_at desc, p.id desc limit :limit";
        String sql = "select owner.id,"
                + " p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + FeedQueryRepository.reactionTypesExpr("post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":viewer")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":viewer")
                + ", case when mfav.user_id is null then false else true end"
                + ", p.hidden_at"
                + " from _user owner"
                + " left join (" + inner + ") page on true"
                + " left join _post p on p.id = page.id"
                + " left join _user a on a.id = p.user_id"
                + " and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id"
                + " and mr.user_id = :viewer"
                + " left join user_follow mf on mf.follower_id = :viewer"
                + " and mf.following_id = p.user_id"
                + " left join post_favorite mfav on mfav.post_id = p.id"
                + " and mfav.user_id = :viewer"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id"
                + " where lower(owner.username) = lower(:username)"
                + " and owner.disabled_at is null"
                + " order by p.created_at desc, p.id desc, c.name asc";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return new PostList(false, List.of());
        }
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        for (Object[] row : rows) {
            if (row[1] == null) {
                continue;
            }
            Long postId = ((Number) row[1]).longValue();
            PostResponse dto = byId.computeIfAbsent(postId, id -> FeedQueryRepository.toResponse(row, 1));
            if (row[19] != null) {
                CategoryResponse category = new CategoryResponse();
                category.setId(((Number) row[19]).longValue());
                category.setCreatedAt(FeedQueryRepository.toLocalDateTime(row[20]));
                category.setUpdatedAt(FeedQueryRepository.toLocalDateTime(row[21]));
                category.setDisabledAt(FeedQueryRepository.toLocalDateTime(row[22]));
                category.setName((String) row[23]);
                dto.getCategories().add(category);
            }
        }
        return new PostList(true, new ArrayList<>(byId.values()));
    }

    /** Lote de posts por id (1 query), mesma projeção de posts(). */
    public java.util.Map<Long, PostResponse> postsByIds(java.util.Collection<Long> ids, long viewerId) {
        if (ids == null || ids.isEmpty()) {
            return java.util.Map.of();
        }
        String inner = "select p.id from _post p"
                + " where p.id in :ids"
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":viewer");
        String sql = "select 0,"
                + " p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + FeedQueryRepository.reactionTypesExpr("post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":viewer")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":viewer")
                + ", case when mfav.user_id is null then false else true end"
                + ", p.hidden_at"
                + " from (" + inner + ") page"
                + " join _post p on p.id = page.id"
                + " left join _user a on a.id = p.user_id"
                + " and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id"
                + " and mr.user_id = :viewer"
                + " left join user_follow mf on mf.follower_id = :viewer"
                + " and mf.following_id = p.user_id"
                + " left join post_favorite mfav on mfav.post_id = p.id"
                + " and mfav.user_id = :viewer"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id"
                + " order by p.created_at desc, p.id desc, c.name asc";
        @SuppressWarnings("unchecked")
        java.util.List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("ids", ids)
                .setParameter("viewer", viewerId)
                .getResultList();
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        for (Object[] row : rows) {
            Long postId = ((Number) row[1]).longValue();
            PostResponse dto = byId.computeIfAbsent(postId, id -> FeedQueryRepository.toResponse(row, 1));
            if (row[19] != null) {
                CategoryResponse category = new CategoryResponse();
                category.setId(((Number) row[19]).longValue());
                category.setCreatedAt(FeedQueryRepository.toLocalDateTime(row[20]));
                category.setUpdatedAt(FeedQueryRepository.toLocalDateTime(row[21]));
                category.setDisabledAt(FeedQueryRepository.toLocalDateTime(row[22]));
                category.setName((String) row[23]);
                dto.getCategories().add(category);
            }
        }
        return byId;
    }
}
