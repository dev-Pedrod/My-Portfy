package com.myportfy.email.application;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.myportfy.account.domain.User;
import com.myportfy.email.infrastructure.BrevoProperties;
import com.myportfy.platform.infrastructure.config.AppProperties;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Os links do digest usam os publicIds (UUID), nunca o id sequencial (#591). */
class NotificationDigestSenderTest {

    @Test
    void deepLinksUsePublicIds() throws Exception {
        EmailDelivery delivery = mock(EmailDelivery.class);
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        when(delivery.deliver(any(), anyString(), anyString(), html.capture(), any(), any(), any()))
                .thenReturn(true);
        NotificationDigestSender sender = new NotificationDigestSender(
                delivery,
                new AppProperties("https://dev-myportfy.netlify.app"),
                new BrevoProperties(null, "https://api.brevo.com", 0L));

        User user = new User();
        user.setFullName("João Pedro");
        user.setEmail("joao@example.com");
        UUID postPublicId = UUID.fromString("6e264246-3d0c-4a4d-aea2-7eafc7ed1c5d");
        UUID commentPublicId = UUID.fromString("de4cb490-023d-44f1-833e-790c1a3011ca");

        boolean sent = sender.sendNotificationDigestItems(
                user,
                List.of(
                        new NotificationDigestSender.NotificationDigestItem(
                                "Cecilia comentou na sua publicação.", postPublicId, commentPublicId),
                        new NotificationDigestSender.NotificationDigestItem("Aviso de moderação.", null, null)));

        assertTrue(sent);
        String body = html.getValue();
        assertTrue(
                body.contains("/post/" + postPublicId + "?comment=" + commentPublicId),
                "o link do item usa os publicIds");
        assertFalse(body.contains("/post/6?"), "nenhum id sequencial no link");
        assertFalse(body.contains("comment=31"), "nenhum id sequencial no link");
    }
}
