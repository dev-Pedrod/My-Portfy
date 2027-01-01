package com.myportfy.notification.infrastructure;

import com.myportfy.notification.domain.NotificationType;
import java.util.UUID;

/**
 * Lote do digest de e-mail em projeção enxuta (#619): só o que o job
 * e o envio leem — sem a entidade Notification e sem materializar
 * destinatário, ator, post (conteúdo inteiro) e comentário.
 */
public record EmailDueNotification(
        long id,
        long recipientId,
        String recipientUsername,
        String recipientEmail,
        String recipientFullName,
        String actorFullName,
        int actorCount,
        NotificationType type,
        UUID postPublicId,
        UUID commentPublicId,
        String groupKey) {}
