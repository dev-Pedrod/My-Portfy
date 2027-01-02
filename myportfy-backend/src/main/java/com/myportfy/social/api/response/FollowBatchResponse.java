package com.myportfy.social.api.response;

import java.util.List;
import java.util.UUID;

/**
 * Resultado do lote de seguir (#791), um item por alvo do pedido
 * (na ordem do pedido): aplicado traz o estado autoritativo para
 * quem segue — {@code following} (o meu estado atual com o alvo) e
 * {@code followerCount} (o contador do alvo) — e descartado traz
 * só o status, sem derrubar o lote: o motivo do descarte não viaja
 * (#926), quem chama o trata sem ele. Campos de resumo nulos em
 * item descartado.
 */
public record FollowBatchResponse(List<Item> results) {

    public static final String APPLIED = "APPLIED";
    public static final String DISCARDED = "DISCARDED";

    public record Item(UUID userId, String status, Boolean following, Long followerCount) {}
}
