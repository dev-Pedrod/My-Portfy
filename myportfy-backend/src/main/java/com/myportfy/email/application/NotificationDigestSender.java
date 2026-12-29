package com.myportfy.email.application;

import com.myportfy.email.infrastructure.BrevoProperties;
import com.myportfy.email.infrastructure.NotificationDigestHtml;
import com.myportfy.platform.infrastructure.config.AppProperties;
import com.myportfy.shared.domain.EmailException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** Resumo de notificações por e-mail (1h sem leitura), com deep links. */
@Service
@Slf4j
public class NotificationDigestSender {

    private static final String EMAIL_EXCEPTION_MESSAGE = "Houve um erro ao tentar enviar este email...";

    private final EmailDelivery delivery;
    private final String frontBaseUrl;
    private final Long notificationTemplateId;

    public NotificationDigestSender(
            EmailDelivery delivery, AppProperties appProperties, BrevoProperties brevoProperties) {
        this.delivery = delivery;
        this.frontBaseUrl = appProperties.frontBaseUrl() == null
                ? ""
                : appProperties.frontBaseUrl().replaceAll("/+$", "");
        this.notificationTemplateId = brevoProperties.notificationTemplateId();
    }

    /** Linha do digest com o alvo do deep link (post e, se houver, comentário). */
    public record NotificationDigestItem(String text, java.util.UUID postPublicId, java.util.UUID commentPublicId) {}

    /**
     * Digest de notificações não vistas (#1058): o e-mail mostra só a
     * notificação mais recente e agrupa as demais em contagem, então
     * o template recebe apenas a mais recente, a contagem das demais
     * e o total de não lidas (minimização: nada além do exibido). Os
     * itens chegam da consulta em ordem crescente de criação, logo a
     * mais recente é a última da lista. Com
     * {@code BREVO_NOTIFICATION_TEMPLATE_ID} configurado, o Brevo usa
     * o template editável no painel (variáveis abaixo) e o HTML do
     * código vira fallback se o template for rejeitado; sem a env, o
     * HTML do código é o envio.
     *
     * Variáveis do template: {@code recipientName}, {@code unreadCount}
     * (total de não lidas), {@code otherCount} (as agrupadas),
     * {@code latestNotification} ({@code text}/{@code url} da mais
     * recente), {@code notificationsUrl} e {@code deepLink} (a mais
     * recente, ou as notificações).
     */
    public boolean sendNotificationDigestItems(DigestRecipient user, java.util.List<NotificationDigestItem> items) {
        if (items.isEmpty()) {
            return false;
        }
        String notificationsUrl = frontBaseUrl + "/feed?notifications=1";
        NotificationDigestItem latestItem = items.get(items.size() - 1);
        NotificationDigestHtml.DigestItem latest =
                new NotificationDigestHtml.DigestItem(latestItem.text(), deepLink(latestItem));
        int totalUnread = items.size();
        int otherCount = totalUnread - 1;
        String html = NotificationDigestHtml.buildNotificationDigest(
                frontBaseUrl, user.fullName(), latest, otherCount, totalUnread, notificationsUrl);
        String latestUrl = latest.url() == null ? notificationsUrl : latest.url();
        java.util.Map<String, Object> params = new java.util.LinkedHashMap<>();
        params.put("recipientName", user.fullName() == null ? "" : user.fullName());
        params.put("unreadCount", totalUnread);
        params.put("otherCount", otherCount);
        params.put("latestNotification", java.util.Map.of("text", latest.text(), "url", latestUrl));
        params.put("notificationsUrl", notificationsUrl);
        params.put("deepLink", latestUrl);
        try {
            if (!delivery.deliver(
                    null,
                    user.email(),
                    "Suas notificações no My-Portfy",
                    html,
                    EmailBudget.Priority.NON_ESSENTIAL,
                    notificationTemplateId,
                    params)) {
                log.warn("Notification digest adiado pelo orçamento diário de e-mail");
                return false;
            }
            return true;
        } catch (Exception e) {
            log.error("Failed to send notification digest to user {}", user.username(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    private String deepLink(NotificationDigestItem item) {
        if (item.postPublicId() == null) {
            return null;
        }
        String url = frontBaseUrl + "/post/" + item.postPublicId();
        return item.commentPublicId() == null ? url : url + "?comment=" + item.commentPublicId();
    }
}
