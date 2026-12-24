package com.myportfy.notification.application;

import com.myportfy.account.domain.User;
import com.myportfy.email.application.EmailService;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * E-mail de notificações não vistas após 1h: varre vencidas não lidas,
 * agrupa por usuário num e-mail só e marca email_sent_at apenas após o
 * envio. Quem viu no site (read_at) nunca entra. Leve para o free tier:
 * uma query indexada a cada 5 minutos, lote limitado.
 */
@Component
@Slf4j
public class NotificationEmailJob {
    private final NotificationRepository notifications;
    private final EmailService emailService;

    public NotificationEmailJob(NotificationRepository n, EmailService e) {
        notifications = n;
        emailService = e;
    }

    @Scheduled(
            fixedDelayString = "${notifications.email-job-delay-ms:300000}",
            initialDelayString = "${notifications.email-job-initial-delay-ms:60000}")
    public void sendDueDigests() {
        List<Notification> due = notifications.findEmailDue(Instant.now(), PageRequest.of(0, 200));
        if (due.isEmpty()) return;
        Map<Long, List<Notification>> byRecipient = new LinkedHashMap<>();
        due.forEach(n -> byRecipient
                .computeIfAbsent(n.getRecipient().getId(), k -> new ArrayList<>())
                .add(n));
        byRecipient.values().forEach(group -> {
            User recipient = group.get(0).getRecipient();
            List<EmailService.NotificationDigestItem> items = group.stream()
                    .map(n -> new EmailService.NotificationDigestItem(
                            line(n),
                            n.getPost() == null ? null : n.getPost().getPublicId(),
                            n.getComment() == null ? null : n.getComment().getPublicId()))
                    .toList();
            try {
                if (emailService.sendNotificationDigestItems(recipient, items)) {
                    notifications.markEmailSent(
                            group.stream().map(Notification::getId).toList(), Instant.now());
                }
            } catch (Exception e) {
                log.error("Notification digest failed for user {}", recipient.getUsername(), e);
            }
        });
    }

    private String line(Notification n) {
        String actor = n.getActor().getFullName();
        return switch (n.getType()) {
            case POST_REACTION -> n.getActorCount() > 1
                    ? actor + " e mais " + (n.getActorCount() - 1) + " reagiram à sua publicação."
                    : actor + " reagiu à sua publicação.";
            case COMMENT_REPLY -> actor + " respondeu seu comentário.";
            case POST_COMMENT -> actor + " comentou na sua publicação.";
            case MENTION -> actor + " mencionou você numa publicação.";
            case MODERATION -> "Aviso de moderação sobre seu conteúdo: ele foi ocultado ou restaurado após revisão. Se achar que foi engano, responda a este e-mail para contestar.";
            case FOLLOW -> n.getActorCount() > 1
                    ? actor + " e mais " + (n.getActorCount() - 1) + " começaram a seguir você."
                    : actor + " começou a seguir você.";
        };
    }
}
