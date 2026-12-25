package com.myportfy.social.api.response;

import java.util.List;
import java.util.UUID;

/**
 * Resultado do lote de seguir (#791), um item por alvo do pedido
 * (na ordem do pedido): aplicado traz o estado autoritativo para
 * quem segue — {@code following} (o meu estado atual com o alvo) e
 * {@code followerCount} (o contador do alvo), o mesmo conteúdo do
 * {@code FollowState} dos endpoints unitários — e descartado traz
 * só o {@code code} do descarte, sem derrubar o lote. Campos de
 * resumo nulos em item descartado.
 */
public record FollowBatchResponse(List<Item> results) {

    public static final String APPLIED = "APPLIED";
    public static final String DISCARDED = "DISCARDED";

    public record Item(UUID userId, String status, String code, Boolean following, Long followerCount) {}
}
