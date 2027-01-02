package com.myportfy.moderation.api.response;

import java.time.Instant;
import java.util.UUID;

/**
 * Denúncia do próprio usuário na tela de Configurações (#757):
 * projeção mínima — publicId, tipo do alvo, trecho do snapshot,
 * motivo, status e data. Nenhum id sequencial.
 */
public record MyReportResponse(
        UUID publicId, String targetType, String snapshot, String reason, String status, Instant createdAt) {}
