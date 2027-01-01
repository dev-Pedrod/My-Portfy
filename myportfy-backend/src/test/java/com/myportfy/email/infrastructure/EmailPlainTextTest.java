package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * Texto puro dos e-mails (#1219): gerado do mesmo HTML da casca,
 * com título, saudação, parágrafos, URL da ação e linha do motivo,
 * sem tag nenhuma.
 */
class EmailPlainTextTest {

    private static final String BASE = "https://dev-myportfy.netlify.app";

    @Test
    void accountEmailBecomesReadablePlainText() {
        String link = BASE + "/confirmar-email/token-123";
        String html = AccountEmailHtml.buildEmailConfirmAccount(BASE, "joao", link);

        String text = EmailPlainText.fromHtml(html);

        assertTrue(text.contains("Confirme sua conta"), "título");
        assertTrue(text.contains("Olá, joao!"), "saudação");
        assertTrue(text.contains("Por favor, clique no botão abaixo para confirmar sua conta:"), "parágrafo");
        assertTrue(text.contains("Confirme Agora (" + link + ")"), "ação com a URL");
        assertTrue(text.contains("O link expira em 20 minutos."), "nota de expiração");
        assertTrue(text.contains("\n" + link + "\n"), "link puro de reserva sem duplicar");
        assertTrue(
                text.contains("Você recebeu este e-mail porque uma conta foi criada no My-Portfy com este endereço."),
                "linha do motivo");
        assertFalse(text.contains("<"), "sem tag HTML");
        assertFalse(text.contains("&amp;"), "sem entidade por escapar");
        assertFalse(text.contains("display:none"), "sem a prévia oculta");
    }

    @Test
    void digestBecomesReadablePlainText() {
        String notificationsUrl = BASE + "/feed?notifications=1";
        String html = NotificationDigestHtml.buildNotificationDigest(
                BASE,
                "João Pedro",
                new NotificationDigestHtml.DigestItem(
                        "Cecilia comentou na sua publicação.", BASE + "/post/12?comment=34"),
                5,
                6,
                notificationsUrl);

        String text = EmailPlainText.fromHtml(html);

        assertTrue(text.contains("Suas notificações"));
        assertTrue(text.contains("Olá, João Pedro!"));
        assertTrue(text.contains("Cecilia comentou na sua publicação."));
        assertTrue(text.contains("Ver no My-Portfy → (" + BASE + "/post/12?comment=34)"), "deep link da mais recente");
        assertTrue(text.contains("E mais 5 notificações"));
        assertTrue(text.contains("Ver minhas notificações (" + notificationsUrl + ")"));
        assertTrue(text.contains("Você recebeu este e-mail porque tem notificações não vistas no My-Portfy."));
        assertFalse(text.contains("<"), "sem tag HTML");
        assertFalse(text.contains("position:absolute"), "sem o posicionamento antigo do sino");
    }

    @Test
    void blankHtmlYieldsBlankText() {
        assertTrue(EmailPlainText.fromHtml(null).isEmpty());
        assertTrue(EmailPlainText.fromHtml("").isEmpty());
        assertTrue(EmailPlainText.fromHtml("   ").isEmpty());
    }
}
