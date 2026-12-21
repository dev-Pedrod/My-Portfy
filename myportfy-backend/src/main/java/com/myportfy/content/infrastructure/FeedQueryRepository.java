package com.myportfy.content.infrastructure;

import com.myportfy.content.api.CategoryDto;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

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
    public List<PostGetDto> feed(long me, LocalDateTime cursorAt, long cursorId,
                                 int limit, String searchPattern,
                                 Long categoryId, String categoryName) {
        return feed(me, cursorAt, cursorId, limit, searchPattern,
                categoryId, categoryName, false);
    }

    /**
     * @param followingOnly escopo Seguindo: só posts de quem {@code me}
     *                      segue e os do próprio {@code me}
     *                      (fanout-on-read com EXISTS na PK de
     *                      user_follow, mesma query de projeção)
     */
    public List<PostGetDto> feed(long me, LocalDateTime cursorAt, long cursorId,
                                 int limit, String searchPattern,
                                 Long categoryId, String categoryName,
                                 boolean followingOnly) {
        StringBuilder inner = new StringBuilder(
                "select p.id from _post p where "
                        + "(p.created_at < :cursorAt "
                        + "or (p.created_at = :cursorAt and p.id < :cursorId))"
                        // Silenciado/bloqueado some do feed de quem
                        // olha, na mesma query (NOT EXISTS nas PKs).
                        // Anonimo (:me = -1) nao casa e ve tudo.
                        // Ocultado pela moderação some do feed.
                        + " and p.hidden_at is null"
                        + " and " + BlockMuteSql.authorVisible("p.user_id"));
        appendFilters(inner, searchPattern, categoryId, categoryName,
                followingOnly);
        inner.append(" order by p.created_at desc, p.id desc limit :limit");

        Query query = em.createNativeQuery(
                        projectionSql(inner.toString(),
                                "p.created_at desc, p.id desc, c.name asc"))
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .setParameter("me", me);
        bindFilters(query, searchPattern, categoryId, categoryName);
        return collect(query);
    }

    /** Post com o score de relevância, para montar o cursor. */
    public record ScoredPost(PostGetDto post, double score) {
    }

    /**
     * Feed por relevância em 1 query de projeção: score determinístico
     * sobre os contadores desnormalizados, sem join de agregação:
     * {@code (1 + ln(1 + 3*reacoes + 5*comentarios)) / (idade_horas + 2)^1.2}.
     * Janela de candidatos de 30 dias; {@code asOf} fixo da primeira
     * página congela a idade entre páginas (cursor carrega asOf,
     * score e id). Contador mudando durante a paginação pode repetir
     * ou omitir raramente — aceito nesta etapa, documentado na spec.
     */
    public List<ScoredPost> feedRelevant(long me, LocalDateTime asOf,
                                         double cursorScore, long cursorId,
                                         int limit, String searchPattern,
                                         Long categoryId, String categoryName,
                                         boolean followingOnly) {
        String score = "(1 + ln(1 + 3 * p.reaction_count"
                + " + 5 * p.comment_count))"
                + " / power((extract(epoch from cast(:asOf as timestamp))"
                + " - extract(epoch from p.created_at)) / 3600.0 + 2, 1.2)";
        StringBuilder inner = new StringBuilder(
                "select p.id, " + score + " as score from _post p where "
                        + "p.created_at >= :windowStart"
                        + " and p.created_at <= :asOf"
                        + " and (" + score + " < :cursorScore"
                        + " or (" + score + " = :cursorScore"
                        + " and p.id < :cursorId))"
                        // Ocultado pela moderação some do feed.
                        + " and p.hidden_at is null"
                        + " and " + BlockMuteSql.authorVisible("p.user_id"));
        appendFilters(inner, searchPattern, categoryId, categoryName,
                followingOnly);
        inner.append(" order by score desc, p.id desc limit :limit");

        Query query = em.createNativeQuery(
                        "select page.score, "
                                + projectionColumns()
                                + " from (" + inner + ") page"
                                + projectionJoins()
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
            ScoredPost scored = byId.computeIfAbsent(postId, id ->
                    new ScoredPost(toDto(row, 1),
                            ((Number) row[0]).doubleValue()));
            addCategory(scored.post(), row, 1);
        }
        return new ArrayList<>(byId.values());
    }

    private void appendFilters(StringBuilder inner, String searchPattern,
                               Long categoryId, String categoryName,
                               boolean followingOnly) {
        if (followingOnly) {
            inner.append(" and (p.user_id = :me or exists (select 1"
                    + " from user_follow uf where uf.follower_id = :me"
                    + " and uf.following_id = p.user_id))");
        }
        if (searchPattern != null) {
            inner.append(" and (lower(p.title) like :pattern escape '\\'"
                    + " or lower(p.content) like :pattern escape '\\'"
                    + " or lower(p.description) like :pattern escape '\\')");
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

    private void bindFilters(Query query, String searchPattern,
                             Long categoryId, String categoryName) {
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

    /** Colunas da projeção do post (ver {@link #toDto(Object[], int)}). */
    private String projectionColumns() {
        return "p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.description, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + reactionTypesExpr("post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id")
                + ", case when mfav.user_id is null then false else true end"
                + ", p.hidden_at";
    }

    private String projectionJoins() {
        return " join _post p on p.id = page.id"
                // Autor desativado some do DTO, como na projecao JPQL
                // anterior (SQLRestriction de _user).
                + " left join _user a on a.id = p.user_id and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id and mr.user_id = :me"
                + " left join user_follow mf on mf.follower_id = :me"
                + " and mf.following_id = p.user_id"
                + " left join post_favorite mfav on mfav.post_id = p.id"
                + " and mfav.user_id = :me"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id";
    }

    private String projectionSql(String inner, String orderBy) {
        return "select " + projectionColumns()
                + " from (" + inner + ") page"
                + projectionJoins()
                + " order by " + orderBy;
    }

    private List<PostGetDto> collect(Query query) {
        Map<Long, PostGetDto> byId = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        for (Object[] row : rows) {
            Long postId = ((Number) row[0]).longValue();
            PostGetDto dto = byId.computeIfAbsent(postId, id -> toDto(row));
            addCategory(dto, row, 0);
        }
        return new ArrayList<>(byId.values());
    }

    private void addCategory(PostGetDto dto, Object[] row, int offset) {
        if (row[offset + 19] != null) {
            CategoryDto category = new CategoryDto();
            category.setId(((Number) row[offset + 19]).longValue());
            category.setCreatedAt(toLocalDateTime(row[offset + 20]));
            category.setUpdatedAt(toLocalDateTime(row[offset + 21]));
            category.setDisabledAt(toLocalDateTime(row[offset + 22]));
            category.setName((String) row[offset + 23]);
            dto.getCategories().add(category);
        }
    }

    /** Detalhe em 1 query de projecao, sem entidade/proxy fora da transacao. */
    @SuppressWarnings("unchecked")
    public Optional<PostGetDto> detail(long postId, long me) {
        String sql = "select p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.description, p.imageurl,"
                + " p.reaction_count, p.comment_count,"
                + " a.id, a.created_at, a.updated_at, a.disabled_at,"
                + " a.username, a.full_name, a.profile_pictureurl, a.gender,"
                + " mr.type,"
                + " c.id, c.created_at, c.updated_at, c.disabled_at, c.name,"
                + reactionTypesExpr("post_reactions", "post_id", "p.id")
                + ", case when mf.follower_id is null then false else true end"
                + ", " + BlockMuteSql.mutedByMeExpr("p.user_id")
                + ", " + BlockMuteSql.blockedByMeExpr("p.user_id")
                + ", case when mfav.user_id is null then false else true end"
                + ", p.hidden_at"
                + " from _post p"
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
                .setParameter("postId", postId).setParameter("me", me).getResultList();
        if (rows.isEmpty()) return Optional.empty();
        PostGetDto dto = toDto(rows.get(0));
        for (Object[] row : rows) {
            if (row[19] != null) {
                CategoryDto category = new CategoryDto();
                category.setId(((Number) row[19]).longValue());
                category.setCreatedAt(toLocalDateTime(row[20]));
                category.setUpdatedAt(toLocalDateTime(row[21]));
                category.setDisabledAt(toLocalDateTime(row[22]));
                category.setName((String) row[23]);
                dto.getCategories().add(category);
            }
        }
        return Optional.of(dto);
    }

    private PostGetDto toDto(Object[] row) {
        return toDto(row, 0);
    }

    /**
     * Linha da projeção de post (feed/detalhe/perfil/salvos) para DTO.
     * {@code offset} desloca as colunas quando a query traz uma coluna
     * extra antes do post (dono do perfil, data do favorito). Colunas:
     * post(10) autor(8) minhaReação categorias(5) tipos seguido
     * silenciado bloqueado favoritado.
     */
    public static PostGetDto toDto(Object[] row, int offset) {
        PostGetDto dto = new PostGetDto();
        dto.setId(((Number) row[offset]).longValue());
        dto.setCreatedAt(toLocalDateTime(row[offset + 1]));
        dto.setUpdatedAt(toLocalDateTime(row[offset + 2]));
        dto.setDisabledAt(toLocalDateTime(row[offset + 3]));
        dto.setTitle((String) row[offset + 4]);
        dto.setContent((String) row[offset + 5]);
        dto.setDescription((String) row[offset + 6]);
        dto.setImageURL((String) row[offset + 7]);
        dto.setReactionCount(((Number) row[offset + 8]).intValue());
        dto.setCommentCount(((Number) row[offset + 9]).intValue());
        if (row[offset + 10] != null) {
            dto.setAuthor(new UserGetDto(
                    ((Number) row[offset + 10]).longValue(),
                    toLocalDateTime(row[offset + 11]),
                    toLocalDateTime(row[offset + 12]),
                    toLocalDateTime(row[offset + 13]),
                    (String) row[offset + 14],
                    (String) row[offset + 15], (String) row[offset + 16],
                    row[offset + 17] == null ? null
                            : Gender.valueOf((String) row[offset + 17])));
            dto.getAuthor().setFollowedByMe(
                    Boolean.TRUE.equals(row[offset + 25]));
            dto.getAuthor().setMutedByMe(
                    Boolean.TRUE.equals(row[offset + 26]));
            dto.getAuthor().setBlockedByMe(
                    Boolean.TRUE.equals(row[offset + 27]));
        }
        String myReaction = (String) row[offset + 18];
        dto.setReactedByMe(myReaction != null);
        dto.setMyReactionType(myReaction);
        dto.setReactionTypes(parseReactionTypes((String) row[offset + 24]));
        dto.setFavoritedByMe(Boolean.TRUE.equals(row[offset + 28]));
        dto.setHidden(row[offset + 29] != null);
        return dto;
    }

    /**
     * Tipos de reação presentes como CSV ("LIKE,IDEA"), agregados na
     * mesma query da página (sem N+1 e sem multiplicar linhas do join
     * de categorias). CASE+SUM é portável Postgres/H2; ordem fixa é a
     * da bandeja de reações. A subquery usa o índice (fk, user_id).
     */
    public static String reactionTypesExpr(String table, String fk, String outerId) {
        StringBuilder expr = new StringBuilder("(select ");
        String[] types = {"LIKE", "LIGHTNING", "CLAP", "IDEA"};
        for (int i = 0; i < types.length; i++) {
            if (i > 0) expr.append(" || ");
            expr.append("case when sum(case when type = '").append(types[i])
                    .append("' then 1 else 0 end) > 0 then '")
                    .append(types[i]).append(",' else '' end");
        }
        return expr.append(" from ").append(table)
                .append(" where ").append(fk).append(" = ").append(outerId)
                .append(")").toString();
    }

    public static List<String> parseReactionTypes(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        return java.util.Arrays.stream(csv.split(","))
                .filter(t -> !t.isBlank()).toList();
    }

    /** Timestamp nativo varia por banco (H2 x Postgres); normaliza aqui. */
    public static LocalDateTime toLocalDateTime(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof LocalDateTime local) {
            return local;
        }
        if (value instanceof Timestamp timestamp) {
            return timestamp.toLocalDateTime();
        }
        if (value instanceof OffsetDateTime offset) {
            return offset.toLocalDateTime();
        }
        if (value instanceof Instant instant) {
            return LocalDateTime.ofInstant(instant, java.time.ZoneOffset.UTC);
        }
        throw new IllegalStateException("Tipo de timestamp inesperado: "
                + value.getClass());
    }
}
