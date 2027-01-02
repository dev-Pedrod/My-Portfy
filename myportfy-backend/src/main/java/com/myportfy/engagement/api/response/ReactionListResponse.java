package com.myportfy.engagement.api.response;

import java.util.List;

/**
 * O "quem reagiu" (#855): a página de pessoas (cursor keyset, na
 * ordem recente-primeiro; filtrada por grupo quando o pedido traz o
 * emoji) e os grupos do post inteiro — emoji + contagem cheia de
 * contas ativas visíveis para quem lê, contagem desc — que alimentam
 * os chips da folha de reações. {@code total} é a soma dos grupos.
 */
public record ReactionListResponse(
        List<ReactionUserResponse> items, String nextCursor, List<ReactionSummary> groups, long total) {}
