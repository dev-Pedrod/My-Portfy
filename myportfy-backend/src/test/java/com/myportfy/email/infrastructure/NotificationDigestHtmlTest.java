package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * Resumo de notificações na casca nova (#1058): só a mais recente,
 * as demais agrupadas e o sino com o total de não lidas.
 */
class NotificationDigestHtmlTest {

    private static final String BASE = "https://dev-myportfy.netlify.app";
    private static final String NOTIFICATIONS_URL = BASE + "/feed?notifications=1";

    @Test
    void digestShowsOnlyLatestGroupsTheRestAndHasBellWithTotalUnread() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem(
                        "Cecilia comentou na sua publicação.", BASE + "/post/12?comment=34"),
                5,
                6,
                NOTIFICATIONS_URL);

        assertTrue(html.contains(BASE + "/email/logo.png"), "logo da casca");
        assertTrue(html.contains(BASE + "/email/bell.png"), "sino em PNG no cabeçalho");
        assertTrue(html.contains(">6</span>"), "badge com o total de não lidas");
        assertTrue(html.contains("background:#DC143C"), "badge crimson igual ao da navbar");
        assertTrue(html.contains("Notificações"), "rótulo do sino");
        assertTrue(html.contains("Suas notificações"));
        assertTrue(html.contains("Olá, João Pedro!"));
        assertTrue(html.contains("Cecilia comentou na sua publicação."));
        assertTrue(html.contains("href=\"" + BASE + "/post/12?comment=34\""));
        assertTrue(html.contains("E mais <strong>5 notificações</strong>"), "demais agrupadas no cartão tracejado");
        assertTrue(html.contains("border:1px dashed"), "cartão tracejado das agrupadas");
        assertTrue(html.contains("Ver todas"));
        assertTrue(html.contains("Ver minhas notificações"));
        assertTrue(html.contains("href=\"" + NOTIFICATIONS_URL + "\""), "links abrem o painel de notificações");
        assertTrue(
                html.contains("Você recebeu este e-mail porque tem notificações não vistas no My-Portfy."),
                "linha miúda fora do cartão");
    }

    /** #1219: o sino não usa posicionamento absoluto, que os clientes de e-mail quebram. */
    @Test
    void bellHasNoAbsolutePositioning() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem("Bruno reagiu à sua publicação.", null),
                0,
                1,
                NOTIFICATIONS_URL);

        assertFalse(html.contains("position:absolute"), "badge sem posicionamento absoluto");
        assertFalse(html.contains("position:relative"), "sino sem posicionamento relativo");
        assertTrue(html.contains(">1</span>"), "badge segue presente como pílula ao lado do sino");
    }

    /** #1219: a prévia da caixa de entrada é o texto da notificação mais recente. */
    @Test
    void preheaderCarriesLatestNotificationText() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem("Cecilia comentou na sua publicação.", null),
                2,
                3,
                NOTIFICATIONS_URL);

        int start = html.indexOf("display:none");
        int end = html.indexOf("</span>", start);
        assertTrue(start >= 0 && end > start, "span de prévia presente");
        String preheader = html.substring(start, end);
        assertTrue(preheader.contains("Cecilia comentou na sua publicação."), "prévia com a notificação mais recente");
        assertFalse(
                preheader.startsWith("display:none;font-size:1px;color:#EEF3F1;max-height:0;overflow:hidden\">3"),
                "prévia não começa pelo número do badge");
    }

    @Test
    void digestWithOneOtherUsesSingular() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem("Bruno reagiu à sua publicação.", null),
                1,
                2,
                NOTIFICATIONS_URL);

        assertTrue(html.contains("E mais <strong>1 notificação</strong>"));
        assertTrue(html.contains(">2</span>"), "badge soma a exibida e a agrupada");
    }

    @Test
    void digestWithNoOthersHasNoGroupedCard() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem("Bruno reagiu à sua publicação.", null),
                0,
                1,
                NOTIFICATIONS_URL);

        assertTrue(html.contains("Bruno reagiu à sua publicação."));
        assertFalse(html.contains("E mais"), "sem agrupadas, sem cartão");
        assertFalse(html.contains("Ver todas"), "sem agrupadas, sem Ver todas");
        assertTrue(html.contains(">1</span>"), "badge com a única não lida");
    }

    @Test
    void digestEscapesUserText() {
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "<script>",
                new NotificationDigestHtml.DigestItem("<b>Ana</b> & \"aspas\"", null),
                0,
                1,
                NOTIFICATIONS_URL);

        assertFalse(html.contains("<script>"));
        assertFalse(html.contains("<b>Ana</b>"));
        assertTrue(html.contains("&lt;b&gt;Ana&lt;/b&gt; &amp; &quot;aspas&quot;"));
    }
}
