package com.myportfy.content.infrastructure;

import com.myportfy.content.api.response.PostImageResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.media.application.ImageDelivery;
import com.myportfy.shared.text.AccentFold;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
                        PostProjection.sql(inner.toString(), "p.created_at desc, p.id desc, c.name asc"), Tuple.class)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("me", me);
        bindFilters(query, searchPattern, categoryId, categoryName);
        List<PostResponse> posts = PostProjection.collect(query);
        attachImages(em, posts, ImageDelivery.Surface.FEED);
        return posts;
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
     *
     * <p>Desde a #621 o score usa a profundidade por pessoa
     * ({@code engagement_score} + comentários em log), o
     * aproveitamento (profundidade ÷ alcance, com piso de 25
     * visualizações para post novo não nascer punido) e o fator
     * pessoal de quem lê, via LEFT JOIN em {@code post_view} na
     * mesma query. Desde a #731 o fator mede interesse, não
     * consumo: nunca viu ×1, viu e interagiu ×0.8 (rotação leve —
     * quem comentou faz parte da conversa), viu sem interagir
     * ×0.5 e, passadas 48h da primeira vista sem interação,
     * ×0.25 (o post teve a chance dele naquele feed).</p>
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
        String eng = "(p.engagement_score + ln(1 + p.comment_count))";
        String score = "((1 + ln(1 + " + eng + "))"
                + " / power((extract(epoch from cast(:asOf as timestamp))"
                + " - extract(epoch from p.created_at)) / 3600.0 + 2, 1.2))"
                + " * least(1.0, power((25.0 + " + eng + ") / (25.0 + p.view_count), 0.5))"
                + " * (case when pv.user_id is null then 1.0"
                + " when pv.interacted then 0.8"
                + " when pv.viewed_at <= :staleViewBefore then 0.25"
                + " else 0.5 end)";
        StringBuilder inner = new StringBuilder("select p.id, " + score + " as score from _post p"
                + " left join post_view pv on pv.post_id = p.id and pv.user_id = :me"
                + " where "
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

        Query query = em.createNativeQuery(
                        "select page.score as page_score, "
                                + PostProjection.columns()
                                + " from (" + inner + ") page"
                                + PostProjection.joins()
                                + " order by page.score desc, p.id desc,"
                                + " c.name asc",
                        Tuple.class)
                .setParameter("asOf", asOf)
                .setParameter("staleViewBefore", asOf.minusHours(48))
                .setParameter("windowStart", asOf.minusDays(30))
                .setParameter("cursorScore", cursorScore)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("me", me);
        bindFilters(query, searchPattern, categoryId, categoryName);

        Map<Long, ScoredPost> byId = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<Tuple> rows = query.getResultList();
        for (Tuple row : rows) {
            Long postId = ((Number) row.get("post_id")).longValue();
            ScoredPost scored = byId.computeIfAbsent(
                    postId, id -> new ScoredPost(toResponse(row), ((Number) row.get("page_score")).doubleValue()));
            PostProjection.addCategory(scored.post(), row);
        }
        List<ScoredPost> scored = new ArrayList<>(byId.values());
        attachImages(em, scored.stream().map(ScoredPost::post).toList(), ImageDelivery.Surface.FEED);
        return scored;
    }

    private void appendFilters(
            StringBuilder inner, String searchPattern, Long categoryId, String categoryName, boolean followingOnly) {
        if (followingOnly) {
            inner.append(" and (p.user_id = :me or exists (select 1"
                    + " from user_follow uf where uf.follower_id = :me"
                    + " and uf.following_id = p.user_id))");
        }
        if (searchPattern != null) {
            inner.append(" and (" + AccentFold.sql("p.title") + " like :pattern escape '\\'" + " or "
                    + AccentFold.sql("p.content") + " like :pattern escape '\\')");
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
        // Detalhe sem o estado de seguir do autor (#925): a projeção
        // nem seleciona a coluna nem paga o join de follows.
        String sql = "select " + PostProjection.columns(false) + " from _post p"
                + " left join _user a on a.id = p.user_id and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id and mr.user_id = :me"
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
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("postId", postId)
                .setParameter("me", me)
                .getResultList();
        if (rows.isEmpty()) return Optional.empty();
        PostResponse dto = PostProjection.toResponse(rows.get(0));
        for (Tuple row : rows) {
            // Detalhe: categoria só com o nome; o id é das listas (#1196).
            PostProjection.addCategoryNameOnly(dto, row);
        }
        attachImages(em, List.of(dto), ImageDelivery.Surface.DETAIL);
        return Optional.of(dto);
    }

    /**
     * Galerias da página em UMA query em lote (#559): nada de uma
     * query por post nem join que multiplique as linhas da projeção.
     * Agrupa em memória por post e preenche {@code images} já
     * ordenadas por posição. Página vazia não paga a query. As URLs
     * saem derivadas para a superfície da leitura (#1093): a galeria
     * e a capa denormalizada ({@code imageURL}) na mesma medida.
     */
    public static void attachImages(EntityManager em, List<PostResponse> posts, ImageDelivery.Surface surface) {
        if (posts == null || posts.isEmpty()) {
            return;
        }
        List<Long> ids =
                posts.stream().map(PostResponse::getId).filter(Objects::nonNull).toList();
        if (ids.isEmpty()) {
            return;
        }
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(
                        "select post_id, public_id, image_url, position,"
                                + " image_focus_x, image_focus_y, image_scale,"
                                + " detail_crop_x, detail_crop_y, detail_crop_width, detail_crop_height"
                                + " from post_image where post_id in :ids"
                                + " order by post_id asc, position asc",
                        Tuple.class)
                .setParameter("ids", ids)
                .getResultList();
        Map<Long, List<PostImageResponse>> byPost = new LinkedHashMap<>();
        for (Tuple row : rows) {
            Long postId = ((Number) row.get("post_id")).longValue();
            byPost.computeIfAbsent(postId, id -> new ArrayList<>())
                    .add(new PostImageResponse(
                            PostProjection.toUuid(row.get("public_id")),
                            ImageDelivery.derive((String) row.get("image_url"), surface),
                            ((Number) row.get("position")).intValue(),
                            toDecimal(row.get("image_focus_x")),
                            toDecimal(row.get("image_focus_y")),
                            toDecimal(row.get("image_scale")),
                            toDecimal(row.get("detail_crop_x")),
                            toDecimal(row.get("detail_crop_y")),
                            toDecimal(row.get("detail_crop_width")),
                            toDecimal(row.get("detail_crop_height"))));
        }
        for (PostResponse post : posts) {
            post.setImages(byPost.getOrDefault(post.getId(), List.of()));
            post.setImageURL(ImageDelivery.derive(post.getImageURL(), surface));
        }
    }

    /** Decimal da projeção nativa: Postgres/H2 devolvem BigDecimal; Number cobre o resto. */
    private static java.math.BigDecimal toDecimal(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.math.BigDecimal decimal) {
            return decimal;
        }
        if (value instanceof Number number) {
            return new java.math.BigDecimal(number.toString());
        }
        return new java.math.BigDecimal(value.toString());
    }

    /**
     * Projeção completa de posts por ids já escolhidos por outra
     * leitura (#1141): a busca global pagina os ids com o ranking
     * dela e renderiza cada post com a MESMA projeção do feed
     * (autor, categorias, minha reação, resumo, favorito, contador
     * de visualizações, galeria), na ordem dos ids — uma query de
     * projeção + a query em lote das galerias, sem N+1. Sem o
     * estado de seguir do autor: a superfície não o exibe (#925).
     */
    public static List<PostResponse> projectByIds(EntityManager em, List<Long> ids, long me) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Query query = em.createNativeQuery(
                        PostProjection.sql("select p.id from _post p where p.id in :ids", "c.name asc", false),
                        Tuple.class)
                .setParameter("ids", ids)
                .setParameter("me", me);
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        for (PostResponse post : PostProjection.collect(query)) {
            byId.put(post.getId(), post);
        }
        List<PostResponse> ordered = new ArrayList<>(ids.size());
        for (Long id : ids) {
            PostResponse post = byId.get(id);
            if (post != null) {
                ordered.add(post);
            }
        }
        attachImages(em, ordered, ImageDelivery.Surface.FEED);
        return ordered;
    }

    public static PostResponse toResponse(Tuple row) {
        return PostProjection.toResponse(row);
    }

    public static void addCategory(PostResponse dto, Tuple row) {
        PostProjection.addCategory(dto, row);
    }

    public static String reactionSummaryExpr(String table, String fk, String outerId) {
        return PostProjection.reactionSummaryExpr(table, fk, outerId);
    }

    public static List<ReactionSummary> parseReactionSummary(String csv) {
        return PostProjection.parseReactionSummary(csv);
    }

    public static LocalDateTime toLocalDateTime(Object value) {
        return PostProjection.toLocalDateTime(value);
    }
}
