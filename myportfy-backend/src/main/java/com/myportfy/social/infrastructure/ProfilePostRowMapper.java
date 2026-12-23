package com.myportfy.social.infrastructure;

import com.myportfy.content.api.response.PostResponse;
import jakarta.persistence.Tuple;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiConsumer;
import java.util.function.Function;

/**
 * Agrupa as linhas da projeção de posts do perfil (uma linha por
 * categoria) em um {@link PostResponse} por post, na ordem da
 * consulta. Linhas sem post (dono sem posts na página) são puladas.
 * A conversão linha → DTO e o acúmulo de categorias chegam como
 * funções de quem chamou: o agrupamento não importa a
 * infrastructure de outro módulo. Usado por {@code posts} e
 * {@code postsByIds} do {@code UserProfileRepository}, que
 * compartilham a mesma projeção.
 */
final class ProfilePostRowMapper {

    private ProfilePostRowMapper() {}

    static Map<Long, PostResponse> groupByPost(
            List<Tuple> rows, Function<Tuple, PostResponse> toResponse, BiConsumer<PostResponse, Tuple> addCategory) {
        Map<Long, PostResponse> byId = new LinkedHashMap<>();
        for (Tuple row : rows) {
            if (row.get("post_id") == null) {
                continue;
            }
            Long postId = ((Number) row.get("post_id")).longValue();
            PostResponse dto = byId.computeIfAbsent(postId, id -> toResponse.apply(row));
            addCategory.accept(dto, row);
        }
        return byId;
    }
}
