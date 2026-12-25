package com.myportfy.engagement.api.response;

import com.myportfy.engagement.domain.ReactionType;
import java.util.List;
import java.util.UUID;

/**
 * Resultado do lote de reações (#787), um item por alvo do pedido
 * (na ordem do pedido): aplicado traz o resumo autoritativo do alvo
 * para quem reagiu — o mesmo formato dos endpoints unitários — e
 * descartado traz só o {@code code} do descarte, sem derrubar o
 * lote. Campos de resumo nulos em item descartado.
 */
public record ReactionBatchResponse(List<Item> results) {

    public static final String APPLIED = "APPLIED";
    public static final String DISCARDED = "DISCARDED";

    public record Item(
            String target,
            UUID id,
            String status,
            String code,
            Integer reactionCount,
            Boolean reactedByMe,
            ReactionType type,
            List<ReactionType> reactionTypes) {}
}
