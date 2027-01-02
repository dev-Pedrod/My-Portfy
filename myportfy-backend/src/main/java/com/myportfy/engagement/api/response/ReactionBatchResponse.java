package com.myportfy.engagement.api.response;

import java.util.List;
import java.util.UUID;

/**
 * Resultado do lote de reações (#787), um item por alvo do pedido
 * (na ordem do pedido): aplicado traz o resumo autoritativo do alvo
 * e descartado traz só o status — o motivo do descarte e o booleano
 * da minha reação não viajam (#926): quem chama trata o descarte
 * sem o motivo e deriva o estado de {@code type != null}. Campos de
 * resumo nulos em item descartado. Desde a #855, {@code type} é o
 * meu emoji atual (o grafema canonizado) e {@code reactionSummary}
 * é o resumo agrupado do alvo (emoji + contagem, contagem desc).
 */
public record ReactionBatchResponse(List<Item> results) {

    public static final String APPLIED = "APPLIED";
    public static final String DISCARDED = "DISCARDED";

    public record Item(
            String target,
            UUID id,
            String status,
            Integer reactionCount,
            String type,
            List<ReactionSummary> reactionSummary) {}
}
