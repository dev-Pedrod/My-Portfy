package com.myportfy.content.infrastructure;

import com.myportfy.content.api.CategoryDto;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.identity.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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
        return em.createNativeQuery(
                        "insert into post_favorite (user_id, post_id, created_at)"
                                + " select :user, p.id, :now from _post p"
                                + " where p.id = :post"
                                + " and (p.hidden_at is null"
                                + " or p.user_id = :user)"
                                + " and " + BlockMuteSql.noBlockEitherWay(
                                        "p.user_id", ":user")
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
        Number count = (Number) em.createNativeQuery(
                        "select count(*) from post_favorite f"
                                + " join _post p on p.id = f.post_id"
                                + " where f.user_id = :user"
                                + " and f.post_id = :post"
                                + " and (p.hidden_at is null"
                                + " or p.user_id = :user)")
                .setParameter("user", userId)
                .setParameter("post", postId)
                .getSingleResult();
        return count.longValue() > 0;
    }

    /** Remove o favorito se existir; idempotente. */
    public int delete(long userId, long postId) {
        return em.createNativeQuery(
                        "delete from post_favorite"
                                + " where user_id = :user and post_id = :post")
                .setParameter("user", userId)
                .setParameter("post", postId)
                .executeUpdate();
    }

    /** Linha da lista com a data do favorito para o cursor. */
    public record FavoriteRow(PostGetDto post, Instant favoritedAt) {
    }

    /**
     * Salvos do usuário, favoritados recentemente primeiro, na mesma
     * projeção do feed (autor, categorias, minha reação, favoritado).
     * Post excluído some por cascade; autor bloqueado some da lista.
     */
    public List<FavoriteRow> favorites(long userId, Instant cursorAt,
                                       long cursorPostId, int limit) {
        String inner = "select f.post_id, f.created_at from post_favorite f"
                + " join _post p on p.id = f.post_id"
                + " where f.user_id = :user"
                + " and (f.created_at < :cursorAt"
                + " or (f.created_at = :cursorAt"
                + " and f.post_id < :cursorPostId))"
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.noBlockEitherWay("p.user_id", ":user")
                + " order by f.created_at desc, f.post_id desc limit :limit";
        String sql = "select page.created_at,"
                + " p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.description, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + FeedQueryRepository.reactionTypesExpr(
                        "post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id", ":user")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id", ":user")
                + ", true, p.hidden_at"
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
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("user", userId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorPostId", cursorPostId)
                .setParameter("limit", limit)
                .getResultList();
        Map<Long, FavoriteRow> byId = new LinkedHashMap<>();
        for (Object[] row : rows) {
            Long postId = ((Number) row[1]).longValue();
            FavoriteRow favorite = byId.computeIfAbsent(postId,
                    id -> new FavoriteRow(
                            FeedQueryRepository.toDto(row, 1),
                            toInstant(row[0])));
            if (row[20] != null) {
                CategoryDto category = new CategoryDto();
                category.setId(((Number) row[20]).longValue());
                category.setCreatedAt(
                        FeedQueryRepository.toLocalDateTime(row[21]));
                category.setUpdatedAt(
                        FeedQueryRepository.toLocalDateTime(row[22]));
                category.setDisabledAt(
                        FeedQueryRepository.toLocalDateTime(row[23]));
                category.setName((String) row[24]);
                favorite.post().getCategories().add(category);
            }
        }
        return new ArrayList<>(byId.values());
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
        throw new IllegalStateException(
                "Tipo de timestamp inesperado: " + value.getClass());
    }
}
