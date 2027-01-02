package com.myportfy.content.infrastructure;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.content.api.response.PostCategoryResponse;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
import jakarta.persistence.Query;
import jakarta.persistence.Tuple;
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

    /** Colunas da projeção do post, com aliases lidos em {@link #toResponse(Tuple)}. */
    static String columns() {
        return columns(true);
    }

    /**
     * @param authorFollowedByMe o feed carrega o estado de seguir do autor
     *                           (botão Seguir das sugestões); as demais
     *                           superfícies nem selecionam a coluna (#925)
     */
    static String columns(boolean authorFollowedByMe) {
        return "p.id as post_id, p.public_id as post_public_id, p.created_at as post_created_at,"
                + " p.updated_at as post_updated_at,"
                + " p.title as post_title, p.content as post_content, p.imageurl as post_imageurl,"
                + " p.reaction_count as post_reaction_count, p.comment_count as post_comment_count,"
                // Contador de visualizações (#621): o CASE resolve na
                // própria query quem pode ver — o autor sempre; os
                // demais só com a visibilidade efetiva em PUBLIC.
                // Desde a #852 a efetiva é o override do post quando
                // ele existe, senão a preferência da conta do autor.
                // Fora dessas condições a coluna vem null e o campo
                // some da resposta.
                + " case when coalesce(p.view_count_visibility_override, a.view_count_visibility)"
                + " = 'PUBLIC' or p.user_id = :me"
                + " then p.view_count end as post_view_count,"
                // O override cru só interessa a quem edita o post:
                // sai apenas para o autor; para os demais a coluna
                // vem null, indistinguível de "segue a conta".
                + " case when p.user_id = :me then p.view_count_visibility_override end"
                + " as post_view_count_visibility_override,"
                // Autor enxuto (#925): sem a data de criação da conta
                // e sem as expressões de silêncio/bloqueio — nenhuma
                // superfície de post as lê.
                + " a.public_id as author_public_id,"
                + " a.username as author_username, a.full_name as author_full_name,"
                + " a.profile_pictureurl as author_profile_pictureurl, a.gender as author_gender,"
                + " a.avatar_choice as author_avatar_choice,"
                + " mr.type as my_reaction,"
                + " c.id as category_id, c.name as category_name,"
                + reactionSummaryExpr("post_reactions", "post_id", "p.id") + " as reaction_summary,"
                + (authorFollowedByMe
                        ? " case when mf.follower_id is null then false else true end as author_followed_by_me,"
                        : "")
                + " case when mfav.user_id is null then false else true end as favorited_by_me,"
                + " p.hidden_at as post_hidden_at";
    }

    static String joins() {
        return joins(true);
    }

    static String joins(boolean authorFollowedByMe) {
        return " join _post p on p.id = page.id"
                // Autor desativado some do DTO, como na projecao JPQL
                // anterior (SQLRestriction de _user).
                + " left join _user a on a.id = p.user_id and a.disabled_at is null"
                + " left join post_reactions mr on mr.post_id = p.id and mr.user_id = :me"
                + (authorFollowedByMe
                        ? " left join user_follow mf on mf.follower_id = :me" + " and mf.following_id = p.user_id"
                        : "")
                + " left join post_favorite mfav on mfav.post_id = p.id"
                + " and mfav.user_id = :me"
                + " left join _post_categories pc on pc.posts_id = p.id"
                + " left join _category c on c.id = pc.categories_id";
    }

    static String sql(String inner, String orderBy) {
        return sql(inner, orderBy, true);
    }

    static String sql(String inner, String orderBy, boolean authorFollowedByMe) {
        return "select " + columns(authorFollowedByMe) + " from (" + inner + ") page" + joins(authorFollowedByMe)
                + " order by " + orderBy;
    }

    static List<PostResponse> collect(Query query) {
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<Tuple> rows = query.getResultList();
        for (Tuple row : rows) {
            Long postId = ((Number) row.get("post_id")).longValue();
            PostResponse dto = byId.computeIfAbsent(postId, id -> toResponse(row));
            addCategory(dto, row);
        }
        return new ArrayList<>(byId.values());
    }

    static void addCategory(PostResponse dto, Tuple row) {
        if (row.get("category_name") != null) {
            dto.getCategories().add(new PostCategoryResponse(((Number) row.get("category_id")).longValue(), (String)
                    row.get("category_name")));
        }
    }

    /**
     * Categoria só com o nome, para o detalhe do post: o id é
     * consumidor das listas (link da hashtag nos cartões, #1196);
     * o detalhe não o consome e não o devolve (minimização, #926).
     */
    static void addCategoryNameOnly(PostResponse dto, Tuple row) {
        if (row.get("category_name") != null) {
            dto.getCategories().add(new PostCategoryResponse(null, (String) row.get("category_name")));
        }
    }

    /**
     * Linha da projeção de post (feed/detalhe/perfil/salvos) para DTO,
     * lida pelos aliases de {@link #columns()}: post, autor enxuto,
     * minhaReação, categorias (só o nome, #926), tipos, seguido (só onde a
     * projeção o seleciona) e favoritado.
     */
    public static PostResponse toResponse(Tuple row) {
        PostResponse dto = new PostResponse();
        dto.setId(((Number) row.get("post_id")).longValue());
        dto.setPublicId(toUuid(row.get("post_public_id")));
        dto.setCreatedAt(toLocalDateTime(row.get("post_created_at")));
        dto.setUpdatedAt(toLocalDateTime(row.get("post_updated_at")));
        dto.setTitle((String) row.get("post_title"));
        dto.setContent((String) row.get("post_content"));
        dto.setImageURL((String) row.get("post_imageurl"));
        dto.setReactionCount(((Number) row.get("post_reaction_count")).intValue());
        dto.setCommentCount(((Number) row.get("post_comment_count")).intValue());
        // Superfícies com a lista própria de colunas (salvos) não
        // selecionam o contador: alias ausente = campo fora.
        try {
            Object viewCount = row.get("post_view_count");
            if (viewCount != null) dto.setViewCount(((Number) viewCount).intValue());
        } catch (IllegalArgumentException aliasAusente) {
            // sem contador nesta projeção
        }
        try {
            Object override = row.get("post_view_count_visibility_override");
            if (override != null) {
                dto.setViewCountVisibilityOverride(
                        com.myportfy.account.domain.ViewCountVisibility.valueOf((String) override));
            }
        } catch (IllegalArgumentException aliasAusente) {
            // sem override nesta projeção
        }
        if (row.get("author_public_id") != null) {
            dto.setAuthor(new AuthorResponse(
                    toUuid(row.get("author_public_id")),
                    (String) row.get("author_username"),
                    (String) row.get("author_full_name"),
                    (String) row.get("author_profile_pictureurl"),
                    row.get("author_gender") == null ? null : Gender.valueOf((String) row.get("author_gender")),
                    optionalString(row, "author_avatar_choice")));
            // Superfícies sem o estado de seguir (detalhe/salvos/perfil)
            // não selecionam a coluna: alias ausente = campo fora.
            try {
                Object followed = row.get("author_followed_by_me");
                if (followed != null) dto.getAuthor().setFollowedByMe(Boolean.TRUE.equals(followed));
            } catch (IllegalArgumentException aliasAusente) {
                // sem estado de seguir nesta projeção
            }
        }
        String myReaction = (String) row.get("my_reaction");
        dto.setReactedByMe(myReaction != null);
        dto.setMyReaction(myReaction);
        dto.setReactionSummary(parseReactionSummary((String) row.get("reaction_summary")));
        dto.setFavoritedByMe(Boolean.TRUE.equals(row.get("favorited_by_me")));
        dto.setHidden(row.get("post_hidden_at") != null);
        return dto;
    }

    /**
     * Resumo agrupado das reações como CSV de pares ("emoji:3,emoji:1"),
     * agregado na mesma query da página (sem N+1 e sem multiplicar
     * linhas do join de categorias): a subquery agrupa por (alvo,
     * emoji) e o {@code string_agg} junta os pares do alvo — forma
     * portável Postgres/H2 (a derivada agrupada não é correlacionada;
     * o filtro pelo alvo entra no WHERE da subquery escalar, que os
     * dois bancos resolvem). Emoji nunca contém ':' nem ',', então o
     * par se separa sem ambiguidade; a ordenação (contagem desc) é do
     * {@link #parseReactionSummary(String)}, em memória.
     *
     * <p>Reação de conta desativada não acende grupo (#833, régua da
     * #802): a linha segue gravada e volta a acender na reativação,
     * mas enquanto a conta está desativada ela não entra na contagem
     * — o filtro é na leitura, sem tocar em contador.</p>
     */
    public static String reactionSummaryExpr(String table, String fk, String outerId) {
        return "(select string_agg(g.type || ':' || g.cnt, ',') from (select "
                + fk
                + " as grp_target, type, count(*) as cnt from "
                + table
                + " where exists (select 1 from _user ru where ru.id = "
                + table
                + ".user_id and ru.disabled_at is null) group by "
                + fk
                + ", type) g where g.grp_target = "
                + outerId
                + ")";
    }

    public static List<ReactionSummary> parseReactionSummary(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        List<ReactionSummary> groups = new ArrayList<>();
        for (String pair : csv.split(",")) {
            int separator = pair.lastIndexOf(':');
            if (separator <= 0) continue;
            groups.add(
                    new ReactionSummary(pair.substring(0, separator), Integer.parseInt(pair.substring(separator + 1))));
        }
        return ReactionSummary.sorted(groups);
    }

    /**
     * Coluna opcional da projeção: superfícies com lista própria de
     * colunas podem não selecioná-la; alias ausente devolve null
     * (mesma régua do contador de visualizações acima).
     */
    public static String optionalString(Tuple row, String alias) {
        try {
            Object value = row.get(alias);
            return value == null ? null : value.toString();
        } catch (IllegalArgumentException aliasAusente) {
            return null;
        }
    }

    /** Timestamp nativo varia por banco (H2 x Postgres); normaliza aqui. */
    /** UUID da projeção nativa: Postgres devolve UUID, o H2 devolve byte[16]; String por segurança. */
    static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes && bytes.length == 16) {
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
