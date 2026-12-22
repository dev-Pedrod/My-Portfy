package com.myportfy.content.infrastructure;

import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/**
 * Leitura do feed em UMA query de projecao: post + autor + categorias +
 * minha reacao (LEFT JOIN), paginacao keyset (created_at, id) sem
 * COUNT e sem OFFSET. A subquery interna escolhe os ids da pagina
 * (limit size+1 para saber se ha proxima); o join externo com
 * categorias pode multiplicar linhas sem quebrar o limite, e o
 * agrupamento por post acontece aqui, fora do persistence context.
 */
@Repository
public class FeedQueryRepository {

    @PersistenceContext
    private EntityManager em;

    /**
     * @param me id do logado, ou -1 para anonimo (LEFT JOIN nao casa)
     * @param searchPattern padrao LIKE ja escapado/minusculo, ou null
     * @return ate {@code limit} posts, recentes primeiro
     */
    @SuppressWarnings("unchecked")
    public List<PostResponse> feed(
            long me,
            LocalDateTime cursorAt,
            long cursorId,
            int limit,
            String searchPattern,
            Long categoryId,
            String categoryName) {
        return feed(me, cursorAt, cursorId, limit, searchPattern, categoryId, categoryName, false);
    }

    /**
     * @param followingOnly escopo Seguindo: só posts de quem {@code me}
     *                      segue e os do próprio {@code me}
     *                      (fanout-on-read com EXISTS na PK de
     *                      user_follow, mesma query de projeção)
     */
    public List<PostResponse> feed(
            long me,
            LocalDateTime cursorAt,
            long cursorId,
            int limit,
            String searchPattern,
            Long categoryId,
            String categoryName,
            boolean followingOnly) {
        StringBuilder inner = new StringBuilder("select p.id from _post p where "
                + "(p.created_at < :cursorAt "
                + "or (p.created_at = :cursorAt and p.id < :cursorId))"
                // Silenciado/bloqueado some do feed de quem
                // olha, na mesma query (NOT EXISTS nas PKs).
                // Anonimo (:me = -1) nao casa e ve tudo.
                // Ocultado pela moderação some do feed.
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.authorVisible("p.user_id"));
        appendFilters(inner, searchPattern, categoryId, categoryName, followingOnly);
        inner.append(" order by p.created_at desc, p.id desc limit :limit");

        Query query = em.createNativeQuery(
                        PostProjection.sql(inner.toString(), "p.created_at desc, p.id desc, c.name asc"))
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("me", me);
        bindFilters(query, searchPattern, categoryId, categoryName);
        return PostProjection.collect(query);
    }

    /** Post com o score de relevância, para montar o cursor. */
    public record ScoredPost(PostResponse post, double score) {}

    /**
     * Feed por relevância em 1 query de projeção: score determinístico
     * sobre os contadores desnormalizados, sem join de agregação:
     * {@code (1 + ln(1 + 3*reacoes + 5*comentarios)) / (idade_horas + 2)^1.2}.
     * Janela de candidatos de 30 dias; {@code asOf} fixo da primeira
     * página congela a idade entre páginas (cursor carrega asOf,
     * score e id). Contador mudando durante a paginação pode repetir
     * ou omitir raramente — aceito nesta etapa, documentado na spec.
     */
    public List<ScoredPost> feedRelevant(
            long me,
            LocalDateTime asOf,
            double cursorScore,
            long cursorId,
            int limit,
            String searchPattern,
            Long categoryId,
            String categoryName,
            boolean followingOnly) {
        String score = "(1 + ln(1 + 3 * p.reaction_count"
                + " + 5 * p.comment_count))"
                + " / power((extract(epoch from cast(:asOf as timestamp))"
                + " - extract(epoch from p.created_at)) / 3600.0 + 2, 1.2)";
        StringBuilder inner = new StringBuilder("select p.id, " + score + " as score from _post p where "
                + "p.created_at >= :windowStart"
                + " and p.created_at <= :asOf"
                + " and (" + score + " < :cursorScore"
                + " or (" + score + " = :cursorScore"
                + " and p.id < :cursorId))"
                // Ocultado pela moderação some do feed.
                + " and p.hidden_at is null"
                + " and " + BlockMuteSql.authorVisible("p.user_id"));
        appendFilters(inner, searchPattern, categoryId, categoryName, followingOnly);
        inner.append(" order by score desc, p.id desc limit :limit");

        Query query = em.createNativeQuery("select page.score, "
                        + PostProjection.columns()
                        + " from (" + inner + ") page"
                        + PostProjection.joins()
                        + " order by page.score desc, p.id desc,"
                        + " c.name asc")
                .setParameter("asOf", asOf)
                .setParameter("windowStart", asOf.minusDays(30))
                .setParameter("cursorScore", cursorScore)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("me", me);
        bindFilters(query, searchPattern, categoryId, categoryName);

        Map<Long, ScoredPost> byId = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        for (Object[] row : rows) {
            Long postId = ((Number) row[1]).longValue();
            ScoredPost scored = byId.computeIfAbsent(
                    postId, id -> new ScoredPost(toResponse(row, 1), ((Number) row[0]).doubleValue()));
            PostProjection.addCategory(scored.post(), row, 1);
        }
        return new ArrayList<>(byId.values());
    }

    private void appendFilters(
            StringBuilder inner, String searchPattern, Long categoryId, String categoryName, boolean followingOnly) {
        if (followingOnly) {
            inner.append(" and (p.user_id = :me or exists (select 1"
                    + " from user_follow uf where uf.follower_id = :me"
                    + " and uf.following_id = p.user_id))");
        }
        if (searchPattern != null) {
            inner.append(" and (lower(p.title) like :pattern escape '\\'"
                    + " or lower(p.content) like :pattern escape '\\')");
        }
        if (categoryId != null || categoryName != null) {
            inner.append(" and exists (select 1 from _post_categories pc"
                    + " join _category c on c.id = pc.categories_id"
                    + " where pc.posts_id = p.id");
            if (categoryId != null) {
                inner.append(" and c.id = :categoryId");
            }
            if (categoryName != null) {
                inner.append(" and lower(c.name) = :categoryName");
            }
            inner.append(")");
        }
    }

    private void bindFilters(Query query, String searchPattern, Long categoryId, String categoryName) {
        if (searchPattern != null) {
            query.setParameter("pattern", searchPattern);
        }
        if (categoryId != null) {
            query.setParameter("categoryId", categoryId);
        }
        if (categoryName != null) {
            query.setParameter("categoryName", categoryName);
        }
    }

    @SuppressWarnings("unchecked")
    public Optional<PostResponse> detail(long postId, long me) {
        String sql = "select " + PostProjection.columns() + " from _post p"
                + " left join _user a on a.id = p.user_id and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id and mr.user_id = :me"
                + " left join user_follow mf on mf.follower_id = :me"
                + " and mf.following_id = p.user_id"
                + " left join post_favorite mfav on mfav.post_id = p.id"
                + " and mfav.user_id = :me"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id"
                // Bloqueio em qualquer direcao esconde o post direto
                // (404, sem anunciar); silenciado continua acessivel.
                + " where p.id = :postId"
                // Ocultado pela moderação: 404 para terceiros, autor
                // continua vendo com aviso (hidden=true no DTO).
                + " and (p.hidden_at is null or p.user_id = :me) and "
                + BlockMuteSql.noBlockEitherWay("p.user_id")
                + " order by c.name asc";
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("postId", postId)
                .setParameter("me", me)
                .getResultList();
        if (rows.isEmpty()) return Optional.empty();
        PostResponse dto = PostProjection.toResponse(rows.get(0));
        for (Object[] row : rows) {
            if (row[18] != null) {
                CategoryResponse category = new CategoryResponse();
                category.setId(((Number) row[18]).longValue());
                category.setCreatedAt(PostProjection.toLocalDateTime(row[19]));
                category.setUpdatedAt(PostProjection.toLocalDateTime(row[20]));
                category.setDisabledAt(PostProjection.toLocalDateTime(row[21]));
                category.setName((String) row[22]);
                dto.getCategories().add(category);
            }
        }
        return Optional.of(dto);
    }

    public static PostResponse toResponse(Object[] row, int offset) {
        return PostProjection.toResponse(row, offset);
    }

    public static String reactionTypesExpr(String table, String fk, String outerId) {
        return PostProjection.reactionTypesExpr(table, fk, outerId);
    }

    public static List<String> parseReactionTypes(String csv) {
        return PostProjection.parseReactionTypes(csv);
    }

    public static LocalDateTime toLocalDateTime(Object value) {
        return PostProjection.toLocalDateTime(value);
    }
}
