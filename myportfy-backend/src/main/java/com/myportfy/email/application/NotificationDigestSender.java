package com.myportfy.email.application;

import com.myportfy.account.domain.User;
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

    public boolean sendNotificationDigest(User user, java.util.List<String> lines) {
        return sendNotificationDigestItems(
                user,
                lines.stream()
                        .map(line -> new NotificationDigestItem(line, null, null))
                        .toList());
    }

    /**
     * Digest de notificações não vistas: e-mail menta/navy com deep
     * link por item (post/comentário) e botão para as notificações.
     * Com {@code BREVO_NOTIFICATION_TEMPLATE_ID} configurado, o Brevo
     * usa o template editável no painel (variáveis abaixo) e o HTML
     * do código vira fallback se o template for rejeitado; sem a env,
     * o HTML do código é o envio.
     *
     * Variáveis do template: {@code recipientName},
     * {@code notificationCount}, {@code notifications} (lista de
     * {@code text}/{@code url}), {@code notificationsUrl} e
     * {@code deepLink} (primeiro item, ou as notificações).
     */
    public boolean sendNotificationDigestItems(User user, java.util.List<NotificationDigestItem> items) {
        String notificationsUrl = frontBaseUrl + "/feed?notifications=1";
        java.util.List<NotificationDigestHtml.DigestItem> digestItems = items.stream()
                .map(item -> new NotificationDigestHtml.DigestItem(item.text(), deepLink(item)))
                .toList();
        String html = NotificationDigestHtml.buildNotificationDigest(user.getFullName(), digestItems, notificationsUrl);
        java.util.Map<String, Object> params = new java.util.LinkedHashMap<>();
        params.put("recipientName", user.getFullName() == null ? "" : user.getFullName());
        params.put("notificationCount", digestItems.size());
        params.put(
                "notifications",
                digestItems.stream()
                        .map(item -> java.util.Map.of(
                                "text", item.text(), "url", item.url() == null ? notificationsUrl : item.url()))
                        .toList());
        params.put("notificationsUrl", notificationsUrl);
        params.put(
                "deepLink",
                digestItems.stream()
                        .map(NotificationDigestHtml.DigestItem::url)
                        .filter(java.util.Objects::nonNull)
                        .findFirst()
                        .orElse(notificationsUrl));
        try {
            if (!delivery.deliver(
                    null,
                    user.getEmail(),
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
            log.error("Failed to send notification digest to user {}", user.getUsername(), e);
            throw new EmailException(EMAIL_EXCEPTION_MESSAGE);
        }
    }

    private static String stripTrailingSlash(String url) {
        return url != null && url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private String deepLink(NotificationDigestItem item) {
        if (item.postPublicId() == null) {
            return null;
        }
        String url = frontBaseUrl + "/post/" + item.postPublicId();
        return item.commentPublicId() == null ? url : url + "?comment=" + item.commentPublicId();
    }
}
