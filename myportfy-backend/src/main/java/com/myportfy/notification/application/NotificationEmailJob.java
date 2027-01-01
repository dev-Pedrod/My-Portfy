package com.myportfy.notification.application;

import com.myportfy.email.application.DigestRecipient;
import com.myportfy.email.application.EmailService;
import com.myportfy.notification.infrastructure.EmailDueNotification;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * E-mail de notificações não vistas após o atraso configurado: varre
 * vencidas não lidas, agrupa por usuário num e-mail só e marca
 * email_sent_at apenas após o envio. Quem viu no site (read_at) nunca
 * entra. Leve para o free tier: uma query indexada a cada 5 minutos,
 * lote limitado. O lote vem em projeção enxuta (#619): nenhuma
 * entidade é materializada aqui. O digest pode ser desligado por
 * ambiente (#862: notifications.email.enabled); desligado, o job não
 * envia nem marca nada e o pendente fica intacto para quando religar.
 */
@Component
@Slf4j
public class NotificationEmailJob {
    private final NotificationRepository notifications;
    private final EmailService emailService;
    private final NotificationEmailProperties properties;

    public NotificationEmailJob(NotificationRepository n, EmailService e, NotificationEmailProperties properties) {
        notifications = n;
        emailService = e;
        this.properties = properties;
    }

    @Scheduled(
            fixedDelayString = "${notifications.email-job-delay-ms:300000}",
            initialDelayString = "${notifications.email-job-initial-delay-ms:60000}")
    public void sendDueDigests() {
        if (!properties.enabled()) return;
        List<EmailDueNotification> due = notifications.findEmailDue(Instant.now(), PageRequest.of(0, 200));
        if (due.isEmpty()) return;
        Map<Long, List<EmailDueNotification>> byRecipient = new LinkedHashMap<>();
        due.forEach(n -> byRecipient
                .computeIfAbsent(n.recipientId(), k -> new ArrayList<>())
                .add(n));
        byRecipient.values().forEach(group -> {
            EmailDueNotification first = group.get(0);
            DigestRecipient recipient =
                    new DigestRecipient(first.recipientEmail(), first.recipientFullName(), first.recipientUsername());
            List<EmailService.NotificationDigestItem> items = group.stream()
                    .map(n -> new EmailService.NotificationDigestItem(line(n), n.postPublicId(), n.commentPublicId()))
                    .toList();
            try {
                if (emailService.sendNotificationDigestItems(recipient, items)) {
                    notifications.markEmailSent(
                            group.stream().map(EmailDueNotification::id).toList(), Instant.now());
                }
            } catch (Exception e) {
                log.error("Notification digest failed for user {}", recipient.username(), e);
            }
        });
    }

    /**
     * #1223: o e-mail de moderação nomeia o desfecho real, lido do
     * sufixo do groupKey (MODERATION:caso:DESFECHO). Antes a frase
     * era sempre "ocultado ou restaurado", inclusive na remoção.
     * Grupo sem sufixo conhecido (notificação antiga) cai na frase
     * neutra, que não afirma desfecho nenhum.
     */
    private String moderationLine(String groupKey) {
        if (groupKey != null && groupKey.endsWith(":REMOVED")) {
            return "Aviso de moderação: seu conteúdo foi removido após revisão. Se achar que foi engano, responda a este e-mail para contestar.";
        }
        if (groupKey != null && groupKey.endsWith(":HIDDEN")) {
            return "Aviso de moderação: seu conteúdo foi ocultado após revisão. Se achar que foi engano, responda a este e-mail para contestar.";
        }
        if (groupKey != null && groupKey.endsWith(":RESTORED")) {
            return "Aviso de moderação: seu conteúdo foi restaurado após revisão.";
        }
        return "Aviso de moderação sobre seu conteúdo. Se achar que foi engano, responda a este e-mail para contestar.";
    }

    private String line(EmailDueNotification n) {
        String actor = n.actorFullName();
        return switch (n.type()) {
            case POST_REACTION -> n.actorCount() > 1
                    ? actor + " e mais " + (n.actorCount() - 1) + " reagiram à sua publicação."
                    : actor + " reagiu à sua publicação.";
            case COMMENT_REPLY -> actor + " respondeu seu comentário.";
            case POST_COMMENT -> actor + " comentou na sua publicação.";
            case MENTION -> actor + " mencionou você numa publicação.";
            case MODERATION -> moderationLine(n.groupKey());
            case FOLLOW -> n.actorCount() > 1
                    ? actor + " e mais " + (n.actorCount() - 1) + " começaram a seguir você."
                    : actor + " começou a seguir você.";
        };
    }
}
