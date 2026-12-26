package com.myportfy.social.infrastructure;

import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.infrastructure.FeedQueryRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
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

    /** Cabeçalho sem os posts recentes (montados pelo service). */
    public record ProfileHeader(
            Long id,
            java.util.UUID publicId,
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
        List<Tuple> rows = em.createNativeQuery(
                        "select u.id as user_id, u.public_id as user_public_id,"
                                + " u.username as user_username, u.full_name as user_full_name,"
                                + " u.profile_pictureurl as user_profile_pictureurl,"
                                + " u.gender as user_gender, u.biography as user_biography,"
                                + " (select count(*) from user_follow f"
                                + " join _user fu on fu.id = f.follower_id"
                                + " and fu.disabled_at is null"
                                + " where f.following_id = u.id) as follower_count,"
                                + " (select count(*) from user_follow f"
                                + " join _user fu on fu.id = f.following_id"
                                + " and fu.disabled_at is null"
                                + " where f.follower_id = u.id) as following_count,"
                                + " (select count(*) from _post p"
                                + " where p.user_id = u.id"
                                + " and (p.hidden_at is null"
                                + " or u.id = :viewer)) as post_count,"
                                + " case when exists (select 1 from user_follow f"
                                + " where f.follower_id = :viewer"
                                + " and f.following_id = u.id)"
                                + " then true else false end as followed_by_me,"
                                + " " + BlockMuteSql.mutedByMeExpr("u.id", ":viewer") + " as muted_by_me,"
                                + " " + BlockMuteSql.blockedByMeExpr("u.id", ":viewer") + " as blocked_by_me,"
                                + " case when " + BlockMuteSql.noBlockEitherWay("u.id", ":viewer")
                                + " then true else false end as posts_visible,"
                                + " u.show_interactions as show_interactions"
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
        return Optional.of(new ProfileHeader(
                ((Number) row.get("user_id")).longValue(),
                toUuid(row.get("user_public_id")),
                (String) row.get("user_username"),
                (String) row.get("user_full_name"),
                (String) row.get("user_profile_pictureurl"),
                (String) row.get("user_gender"),
                (String) row.get("user_biography"),
                ((Number) row.get("follower_count")).longValue(),
                ((Number) row.get("following_count")).longValue(),
                ((Number) row.get("post_count")).longValue(),
                Boolean.TRUE.equals(row.get("followed_by_me")),
                Boolean.TRUE.equals(row.get("muted_by_me")),
                Boolean.TRUE.equals(row.get("blocked_by_me")),
                Boolean.TRUE.equals(row.get("posts_visible")),
                Boolean.TRUE.equals(row.get("show_interactions"))));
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
        String sql = "select owner.id as profile_owner_id,"
                + " p.id as post_id, p.public_id as post_public_id, p.created_at as post_created_at,"
                + " p.updated_at as post_updated_at,"
                + " p.title as post_title, p.content as post_content,"
                + " p.imageurl as post_imageurl,"
                + " p.reaction_count as post_reaction_count,"
                + " p.comment_count as post_comment_count,"
                // Contador e override com a mesma regra da projeção
                // do feed (#852): efetiva = override do post ou
                // preferência da conta; override cru só do autor.
                + " case when coalesce(p.view_count_visibility_override, a.view_count_visibility)"
                + " = 'PUBLIC' or p.user_id = :viewer then p.view_count end as post_view_count,"
                + " case when p.user_id = :viewer then p.view_count_visibility_override end"
                + " as post_view_count_visibility_override,"
                + " a.public_id as author_public_id, a.created_at as author_created_at,"
                + " a.username as author_username, a.full_name as author_full_name,"
                + " a.profile_pictureurl as author_profile_pictureurl, a.gender as author_gender,"
                + " mr.type as my_reaction_type,"
                + " c.id as category_id, c.name as category_name,"
                + FeedQueryRepository.reactionTypesExpr("post_reactions", "post_id", "p.id")
                + " as reaction_types"
                + ", case when mf.follower_id is null then false else true end as author_followed_by_me"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":viewer") + " as author_muted_by_me"
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":viewer") + " as author_blocked_by_me"
                + ", case when mfav.user_id is null then false else true end as favorited_by_me"
                + ", p.hidden_at as post_hidden_at"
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
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("username", username)
                .setParameter("viewer", viewerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        if (rows.isEmpty()) {
            return new PostList(false, List.of());
        }
        List<PostResponse> items = new ArrayList<>(ProfilePostRowMapper.groupByPost(
                        rows, FeedQueryRepository::toResponse, FeedQueryRepository::addCategory)
                .values());
        // Galerias da página em 1 query em lote (#559), como no feed.
        FeedQueryRepository.attachImages(em, items);
        return new PostList(true, items);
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
        String sql = "select 0 as profile_owner_id,"
                + " p.id as post_id, p.public_id as post_public_id, p.created_at as post_created_at,"
                + " p.updated_at as post_updated_at,"
                + " p.title as post_title, p.content as post_content,"
                + " p.imageurl as post_imageurl,"
                + " p.reaction_count as post_reaction_count,"
                + " p.comment_count as post_comment_count,"
                // Contador e override com a mesma regra da projeção
                // do feed (#852): efetiva = override do post ou
                // preferência da conta; override cru só do autor.
                + " case when coalesce(p.view_count_visibility_override, a.view_count_visibility)"
                + " = 'PUBLIC' or p.user_id = :viewer then p.view_count end as post_view_count,"
                + " case when p.user_id = :viewer then p.view_count_visibility_override end"
                + " as post_view_count_visibility_override,"
                + " a.public_id as author_public_id, a.created_at as author_created_at,"
                + " a.username as author_username, a.full_name as author_full_name,"
                + " a.profile_pictureurl as author_profile_pictureurl, a.gender as author_gender,"
                + " mr.type as my_reaction_type,"
                + " c.id as category_id, c.name as category_name,"
                + FeedQueryRepository.reactionTypesExpr("post_reactions", "post_id", "p.id")
                + " as reaction_types"
                + ", case when mf.follower_id is null then false else true end as author_followed_by_me"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":viewer") + " as author_muted_by_me"
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":viewer") + " as author_blocked_by_me"
                + ", case when mfav.user_id is null then false else true end as favorited_by_me"
                + ", p.hidden_at as post_hidden_at"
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
        java.util.List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("ids", ids)
                .setParameter("viewer", viewerId)
                .getResultList();
        return ProfilePostRowMapper.groupByPost(
                rows, FeedQueryRepository::toResponse, FeedQueryRepository::addCategory);
    }
}
