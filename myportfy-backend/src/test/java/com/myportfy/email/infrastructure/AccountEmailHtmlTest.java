package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Year;
import org.junit.jupiter.api.Test;

/**
 * Casca nova dos e-mails de conta (#1058): identidade do site,
 * botão menta com a URL certa, link puro de reserva e rodapé.
 */
class AccountEmailHtmlTest {

    private static final String BASE = "https://dev-myportfy.netlify.app";

    private static void assertShell(String html, String link, String buttonLabel) {
        assertTrue(html.contains(BASE + "/email/logo.png"), "logo hospedada no front");
        assertTrue(html.contains("alt=\"My-Portfy\""), "alt da logo");
        assertTrue(html.contains("#EEF3F1"), "fundo claro da casca");
        assertTrue(html.contains("#A0F3D0"), "menta da identidade");
        assertTrue(html.contains("max-width:600px"), "cartão de até 600px");
        assertTrue(html.contains("border-radius:16px"), "raio do cartão");
        assertTrue(
                html.contains("<a href=\"" + link + "\" style=\"display:inline-block;padding:14px 34px;"),
                "botão de ação com a URL certa");
        assertTrue(html.contains(">" + buttonLabel + "</a>"), "rótulo do botão");
        assertTrue(html.contains("Se o botão não funcionar, copie e cole este endereço no navegador:"));
        assertTrue(html.contains(">" + link + "</a>"), "link puro de reserva abaixo do botão");
        assertTrue(html.contains(BASE + "/email/logo-m.png"), "marca M do rodapé");
        assertTrue(html.contains("&copy; " + Year.now().getValue() + " My-Portfy"), "assinatura do rodapé");
        assertTrue(html.contains("href=\"" + BASE + "/termos\""), "link de Termos do rodapé");
        assertTrue(html.contains("href=\"" + BASE + "/privacidade\""), "link de Privacidade do rodapé");
        assertFalse(html.contains("blockquote"), "a citação cinza antiga saiu");
        assertFalse(html.contains("#0b0c0c"), "a casca genérica antiga saiu");
        assertFalse(html.contains("—"), "nada de travessão nos textos (#1058)");
        // #1219: a prévia oculta da caixa de entrada vem preenchida.
        int start = html.indexOf("display:none");
        int end = html.indexOf("</span>", start);
        assertTrue(start >= 0 && end > start, "span de prévia presente");
        String preheader = html.substring(html.indexOf('>', start) + 1, end)
                .replace("&zwnj;&nbsp;", "")
                .trim();
        assertFalse(preheader.isEmpty(), "prévia preenchida");
    }

    @Test
    void confirmAccountUsesNewShellWithButtonAndFallbackLink() {
        String link = BASE + "/confirmar-email/token-123";
        String html = AccountEmailHtml.buildEmailConfirmAccount(BASE, "joao", link);

        assertShell(html, link, "Confirme Agora");
        assertTrue(html.contains("Confirme sua conta"));
        assertTrue(html.contains("Olá, joao!"));
        assertTrue(html.contains("O link expira em 20 minutos."));
        assertTrue(html.contains("Você recebeu este e-mail porque uma conta foi criada no My-Portfy"));
        assertEquals(
                3,
                html.split(java.util.regex.Pattern.quote(link), -1).length - 1,
                "link no botão e duas vezes na reserva (href e texto)");
    }

    @Test
    void resetPasswordKeepsTextAndDeadline() {
        String link = BASE + "/reset-password/token-456";
        String html = AccountEmailHtml.buildEmailResetPassword(BASE, "joao", link);

        assertShell(html, link, "Definir nova senha");
        assertTrue(html.contains("Recupere sua conta"));
        assertTrue(html.contains("Seu link expira em 10 minutos."));
        assertTrue(html.contains("Espero ter te ajudado"));
    }

    @Test
    void reactivateAccountHasFixedAccentsAndNoEmDash() {
        String link = BASE + "/reativar-conta/confirmar?token=token-789";
        String html = AccountEmailHtml.buildEmailReactivateAccount(BASE, "joao", link);

        assertShell(html, link, "Reativar minha conta");
        assertTrue(html.contains("Se ele expirar, peça outro na tela de reativação."));
        assertTrue(html.contains("Você tem 30 dias a partir da exclusão para voltar."));
        assertTrue(html.contains("Até já"));
        assertFalse(html.contains("peca outro"), "sem acento não entra");
        assertFalse(html.contains("reativacao"), "sem acento não entra");
        assertFalse(html.contains("Ate ja"), "sem acento não entra");
    }

    @Test
    void emailChangeReleaseUsesNewShell() {
        String link = BASE + "/confirmar-troca-email/token-abc";
        String html = AccountEmailHtml.buildEmailChangeRelease(BASE, "joao", link);

        assertShell(html, link, "Liberar a troca");
        assertTrue(html.contains("Libere a troca de e-mail"));
        assertTrue(html.contains("nada muda sem a liberação"));
        assertTrue(html.contains("O link expira em 1 hora."));
    }

    @Test
    void emailChangeConfirmationUsesNewShell() {
        String link = BASE + "/confirmar-novo-email/token-def";
        String html = AccountEmailHtml.buildEmailChangeConfirmation(BASE, "joao", link);

        assertShell(html, link, "Confirmar novo e-mail");
        assertTrue(html.contains("Confirme seu novo e-mail"));
        assertTrue(html.contains("a troca só vale depois deste clique"));
    }

    @Test
    void accountDeletedHasFixedAccentsAndNoExpiry() {
        String link = BASE + "/reativar-conta";
        String html = AccountEmailHtml.buildEmailAccountDeleted(BASE, "joao", link);

        assertShell(html, link, "Reativar minha conta");
        assertTrue(html.contains("Sua conta foi excluída"));
        assertTrue(html.contains("suas publicações foram apagadas"));
        assertTrue(html.contains("a exclusão é definitiva e seu @ e seu e-mail voltam a ficar disponíveis"));
        assertTrue(html.contains("Obrigado por ter feito parte"));
        assertFalse(html.contains("expira em"), "o link da tela de reativação não tem prazo no e-mail");
        assertFalse(html.contains("excluida"), "sem acento não entra");
        assertFalse(html.contains("publicacoes"), "sem acento não entra");
        assertFalse(html.contains("disponiveis"), "sem acento não entra");
    }
}
