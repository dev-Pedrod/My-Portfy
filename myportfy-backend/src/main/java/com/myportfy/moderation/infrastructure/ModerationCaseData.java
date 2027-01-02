package com.myportfy.moderation.infrastructure;

/**
 * Leitura interna do caso para os fluxos de decisão (status, autor do
 * alvo e componentes do score). Não é resposta de API: o que sai para
 * o front é o {@code ModerationCaseResponse}, enxuto (#617).
 */
public record ModerationCaseData(
        long id,
        String targetType,
        long targetId,
        long targetAuthorId,
        String status,
        String scoreComponents,
        boolean targetHidden) {}
