package com.myportfy.moderation.api.response;

import java.time.Instant;

/**
 * Entrada do histórico do caso. Sem id sequencial (#1117): a
 * entrada nunca é endereçada individualmente e a tela só exibe
 * ação, motivo e data.
 */
public record ModerationLogResponse(String action, String reason, Instant createdAt) {}
