package com.myportfy.content.infrastructure;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.Query;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Projeção única do post (colunas, joins e linha -> resposta). */
final class PostProjection {

    private PostProjection() {}

    /** Colunas da projeção do post (ver {@link #toResponse(Object[], int)}). */
    static String columns() {
        return "p.id, p.created_at, p.updated_at, p.disabled_at,"
                + " p.title, p.content, p.imageurl,"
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

    static String joins() {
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

    static String sql(String inner, String orderBy) {
        return "select " + columns() + " from (" + inner + ") page" + joins() + " order by " + orderBy;
    }

    static List<PostResponse> collect(Query query) {
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        for (Object[] row : rows) {
            Long postId = ((Number) row[0]).longValue();
            PostResponse dto = byId.computeIfAbsent(postId, id -> toResponse(row));
            addCategory(dto, row, 0);
        }
        return new ArrayList<>(byId.values());
    }

    static void addCategory(PostResponse dto, Object[] row, int offset) {
        if (row[offset + 18] != null) {
            CategoryResponse category = new CategoryResponse();
            category.setId(((Number) row[offset + 18]).longValue());
            category.setCreatedAt(toLocalDateTime(row[offset + 19]));
            category.setUpdatedAt(toLocalDateTime(row[offset + 20]));
            category.setDisabledAt(toLocalDateTime(row[offset + 21]));
            category.setName((String) row[offset + 22]);
            dto.getCategories().add(category);
        }
    }

    /** Detalhe em 1 query de projecao, sem entidade/proxy fora da transacao. */
    static PostResponse toResponse(Object[] row) {
        return toResponse(row, 0);
    }

    /**
     * Linha da projeção de post (feed/detalhe/perfil/salvos) para DTO.
     * {@code offset} desloca as colunas quando a query traz uma coluna
     * extra antes do post (dono do perfil, data do favorito). Colunas:
     * post(9) autor(8) minhaReação categorias(5) tipos seguido
     * silenciado bloqueado favoritado.
     */
    public static PostResponse toResponse(Object[] row, int offset) {
        PostResponse dto = new PostResponse();
        dto.setId(((Number) row[offset]).longValue());
        dto.setCreatedAt(toLocalDateTime(row[offset + 1]));
        dto.setUpdatedAt(toLocalDateTime(row[offset + 2]));
        dto.setDisabledAt(toLocalDateTime(row[offset + 3]));
        dto.setTitle((String) row[offset + 4]);
        dto.setContent((String) row[offset + 5]);
        dto.setImageURL((String) row[offset + 6]);
        dto.setReactionCount(((Number) row[offset + 7]).intValue());
        dto.setCommentCount(((Number) row[offset + 8]).intValue());
        if (row[offset + 9] != null) {
            dto.setAuthor(new UserResponse(
                    ((Number) row[offset + 9]).longValue(),
                    toLocalDateTime(row[offset + 10]),
                    toLocalDateTime(row[offset + 11]),
                    toLocalDateTime(row[offset + 12]),
                    (String) row[offset + 13],
                    (String) row[offset + 14],
                    (String) row[offset + 15],
                    row[offset + 16] == null ? null : Gender.valueOf((String) row[offset + 16])));
            dto.getAuthor().setFollowedByMe(Boolean.TRUE.equals(row[offset + 24]));
            dto.getAuthor().setMutedByMe(Boolean.TRUE.equals(row[offset + 25]));
            dto.getAuthor().setBlockedByMe(Boolean.TRUE.equals(row[offset + 26]));
        }
        String myReaction = (String) row[offset + 17];
        dto.setReactedByMe(myReaction != null);
        dto.setMyReactionType(myReaction);
        dto.setReactionTypes(parseReactionTypes((String) row[offset + 23]));
        dto.setFavoritedByMe(Boolean.TRUE.equals(row[offset + 27]));
        dto.setHidden(row[offset + 28] != null);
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
        String[] types = {"LIKE", "LIGHTNING", "CLAP", "IDEA", "FUNNY"};
        for (int i = 0; i < types.length; i++) {
            if (i > 0) expr.append(" || ");
            expr.append("case when sum(case when type = '")
                    .append(types[i])
                    .append("' then 1 else 0 end) > 0 then '")
                    .append(types[i])
                    .append(",' else '' end");
        }
        return expr.append(" from ")
                .append(table)
                .append(" where ")
                .append(fk)
                .append(" = ")
                .append(outerId)
                .append(")")
                .toString();
    }

    public static List<String> parseReactionTypes(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        return java.util.Arrays.stream(csv.split(",")).filter(t -> !t.isBlank()).toList();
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
        throw new IllegalStateException("Tipo de timestamp inesperado: " + value.getClass());
    }
}
