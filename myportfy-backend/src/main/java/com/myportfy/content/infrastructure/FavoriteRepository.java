package com.myportfy.content.infrastructure;

import com.myportfy.content.api.response.PostResponse;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;

/**
 * Favoritar/salvos em SQL nativo por IDs: escrita idempotente sem
 * carregar entidade, lista em 1 query de projeção keyset pela data
 * do favorito (created_at, post_id), sem COUNT e sem OFFSET.
 * Privado: nada aqui notifica o autor nem expõe contador.
 */
@Repository
public class FavoriteRepository {

    @PersistenceContext
    private EntityManager em;

    /**
     * Insere o favorito se o post existir e não houver bloqueio em
     * qualquer direção com o autor.
     *
     * @return 1 se inseriu, 0 se já era favorito ou post indisponível
     */
    public int insert(long userId, long postId, Instant now) {
        return em.createNativeQuery("insert into post_favorite (user_id, post_id, created_at)"
                        + " select :user, p.id, :now from _post p"
                        + " where p.id = :post"
                        + " and (p.hidden_at is null"
                        + " or p.user_id = :user)"
                        + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":user")
                        + " on conflict do nothing")
                .setParameter("user", userId)
                .setParameter("post", postId)
                .setParameter("now", now)
                .executeUpdate();
    }

    /**
     * Favorito já existente só conta se o post continua visível para
     * quem favoritou (oculto de terceiro é inexistente, #294).
     */
    public boolean exists(long userId, long postId) {
        Number count = (Number) em.createNativeQuery("select count(*) from post_favorite f"
                        + " join _post p on p.id = f.post_id"
                        + " where f.user_id = :user"
                        + " and f.post_id = :post"
                        + " and (p.hidden_at is null"
                        + " or p.user_id = :user)"
                        + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":user"))
                .setParameter("user", userId)
                .setParameter("post", postId)
                .getSingleResult();
        return count.longValue() > 0;
    }

    /** Remove o favorito se existir; idempotente. */
    public int delete(long userId, long postId) {
        return em.createNativeQuery("delete from post_favorite" + " where user_id = :user and post_id = :post")
                .setParameter("user", userId)
                .setParameter("post", postId)
                .executeUpdate();
    }

    /** Linha da lista com a data do favorito para o cursor. */
    public record FavoriteRow(PostResponse post, Instant favoritedAt) {}

    /**
     * Salvos do usuário, favoritados recentemente primeiro, na mesma
     * projeção do feed (autor, categorias, minha reação, favoritado).
     * Post excluído some por cascade; autor bloqueado some da lista.
     */
    public List<FavoriteRow> favorites(long userId, Instant cursorAt, long cursorPostId, int limit) {
        String inner = "select f.post_id, f.created_at from post_favorite f"
                + " join _post p on p.id = f.post_id"
                + " where f.user_id = :user"
                + " and (f.created_at < :cursorAt"
                + " or (f.created_at = :cursorAt"
                + " and f.post_id < :cursorPostId))"
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":user")
                + " order by f.created_at desc, f.post_id desc limit :limit";
        String sql = "select page.created_at as favorited_at,"
                + " p.id as post_id, p.public_id as post_public_id, p.created_at as post_created_at,"
                + " p.updated_at as post_updated_at,"
                + " p.title as post_title, p.content as post_content, p.imageurl as post_imageurl,"
                + " p.reaction_count as post_reaction_count, p.comment_count as post_comment_count,"
                // Contador e override com a mesma regra da projeção
                // do feed (#852): efetiva = override do post ou
                // preferência da conta; override cru só do autor.
                + " case when coalesce(p.view_count_visibility_override, a.view_count_visibility)"
                + " = 'PUBLIC' or p.user_id = :user then p.view_count end as post_view_count,"
                + " case when p.user_id = :user then p.view_count_visibility_override end"
                + " as post_view_count_visibility_override,"
                + " a.public_id as author_public_id, a.created_at as author_created_at,"
                + " a.username as author_username, a.full_name as author_full_name,"
                + " a.profile_pictureurl as author_profile_pictureurl, a.gender as author_gender,"
                + " mr.type as my_reaction_type,"
                + " c.id as category_id, c.name as category_name,"
                + FeedQueryRepository.reactionTypesExpr("post_reactions", "post_id", "p.id")
                + " as reaction_types"
                + ", case when mf.follower_id is null then false else true end as author_followed_by_me"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":user") + " as author_muted_by_me"
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":user") + " as author_blocked_by_me"
                + ", true as favorited_by_me, p.hidden_at as post_hidden_at"
                + " from (" + inner + ") page"
                + " join _post p on p.id = page.post_id"
                + " left join _user a on a.id = p.user_id"
                + " and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id"
                + " and mr.user_id = :user"
                + " left join user_follow mf on mf.follower_id = :user"
                + " and mf.following_id = p.user_id"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id"
                + " order by page.created_at desc, page.post_id desc, c.name asc";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("user", userId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorPostId", cursorPostId)
                .setParameter("limit", limit)
                .getResultList();
        Map<Long, FavoriteRow> byId = new LinkedHashMap<>();
        for (Tuple row : rows) {
            Long postId = ((Number) row.get("post_id")).longValue();
            FavoriteRow favorite = byId.computeIfAbsent(
                    postId,
                    id -> new FavoriteRow(FeedQueryRepository.toResponse(row), toInstant(row.get("favorited_at"))));
            PostProjection.addCategory(favorite.post(), row);
        }
        List<FavoriteRow> favorites = new ArrayList<>(byId.values());
        // Galerias da página em 1 query em lote (#559), como no feed.
        FeedQueryRepository.attachImages(
                em, favorites.stream().map(FavoriteRow::post).toList());
        return favorites;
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
