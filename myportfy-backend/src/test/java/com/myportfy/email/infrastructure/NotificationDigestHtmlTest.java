package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class NotificationDigestHtmlTest {

    @Test
    void notificationDigestHasIdentityDeepLinksAndCta() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                "João Pedro",
                List.of(
                        new NotificationDigestHtml.DigestItem(
                                "Cecilia comentou na sua publicação.",
                                "https://dev-myportfy.netlify.app/post/12?comment=34"),
                        new NotificationDigestHtml.DigestItem("Bruno reagiu à sua publicação.", null)),
                "https://dev-myportfy.netlify.app/feed?notifications=1");

        assertTrue(html.contains("#101522"), "navy da identidade");
        assertTrue(html.contains("#A0F3D0"), "menta da identidade");
        assertTrue(html.contains("Olá João Pedro,"));
        assertTrue(html.contains("Cecilia comentou na sua publicação."));
        assertTrue(html.contains("href=\"https://dev-myportfy.netlify.app/post/12?comment=34\""));
        assertTrue(html.contains("href=\"https://dev-myportfy.netlify.app/feed?notifications=1\""));
        assertTrue(html.contains("Ver minhas notificações"));
    }

    @Test
    void notificationDigestEscapesUserText() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                "<script>",
                List.of(new NotificationDigestHtml.DigestItem("<b>Ana</b> & \"aspas\"", null)),
                "https://example.com/feed?notifications=1");

        assertFalse(html.contains("<script>"));
        assertFalse(html.contains("<b>Ana</b>"));
        assertTrue(html.contains("&lt;b&gt;Ana&lt;/b&gt; &amp; &quot;aspas&quot;"));
    }
}
