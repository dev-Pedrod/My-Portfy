package com.myportfy.email.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.myportfy.email.infrastructure.BrevoProperties;
import com.myportfy.platform.infrastructure.config.AppProperties;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Os links do digest usam os publicIds (UUID), nunca o id sequencial (#591). */
class NotificationDigestSenderTest {

    @Test
    @SuppressWarnings("unchecked")
    void digestShowsOnlyLatestAndUsesPublicIds() throws Exception {
        EmailDelivery delivery = mock(EmailDelivery.class);
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        when(delivery.deliver(any(), anyString(), anyString(), html.capture(), any(), any(), params.capture()))
                .thenReturn(true);
        NotificationDigestSender sender = new NotificationDigestSender(
                delivery,
                new AppProperties("https://dev-myportfy.netlify.app"),
                new BrevoProperties(null, "https://api.brevo.com", 0L));

        DigestRecipient user = new DigestRecipient("joao@example.com", "João Pedro", "joao");
        UUID postPublicId = UUID.fromString("6e264246-3d0c-4a4d-aea2-7eafc7ed1c5d");
        UUID commentPublicId = UUID.fromString("de4cb490-023d-44f1-833e-790c1a3011ca");

        // A consulta devolve em ordem crescente de criação: a mais
        // recente é a última, e é a única que o e-mail exibe (#1058).
        boolean sent = sender.sendNotificationDigestItems(
                user,
                List.of(
                        new NotificationDigestSender.NotificationDigestItem("Aviso de moderação.", null, null),
                        new NotificationDigestSender.NotificationDigestItem(
                                "Cecilia comentou na sua publicação.", postPublicId, commentPublicId)));

        assertTrue(sent);
        String body = html.getValue();
        assertTrue(
                body.contains("/post/" + postPublicId + "?comment=" + commentPublicId),
                "o link do item usa os publicIds");
        assertFalse(body.contains("/post/6?"), "nenhum id sequencial no link");
        assertFalse(body.contains("comment=31"), "nenhum id sequencial no link");
        assertTrue(body.contains("Cecilia comentou na sua publicação."), "a mais recente é exibida");
        assertFalse(body.contains("Aviso de moderação."), "as demais não são exibidas, só contadas");
        assertTrue(body.contains("E mais <strong>1 notificação</strong>"));

        Map<String, Object> sentParams = params.getValue();
        assertEquals(2, sentParams.get("unreadCount"), "total de não lidas");
        assertEquals(1, sentParams.get("otherCount"), "contagem das agrupadas");
        Map<String, String> latest = (Map<String, String>) sentParams.get("latestNotification");
        assertEquals("Cecilia comentou na sua publicação.", latest.get("text"));
        assertEquals(
                "https://dev-myportfy.netlify.app/post/" + postPublicId + "?comment=" + commentPublicId,
                latest.get("url"));
        assertFalse(sentParams.containsKey("notifications"), "a lista inteira não vai mais ao template");
    }

    @Test
    void emptyDigestIsNotSent() {
        EmailDelivery delivery = mock(EmailDelivery.class);
        NotificationDigestSender sender = new NotificationDigestSender(
                delivery,
                new AppProperties("https://dev-myportfy.netlify.app"),
                new BrevoProperties(null, "https://api.brevo.com", 0L));

        boolean sent = sender.sendNotificationDigestItems(
                new DigestRecipient("joao@example.com", "João Pedro", "joao"), List.of());

        assertFalse(sent);
    }
}
