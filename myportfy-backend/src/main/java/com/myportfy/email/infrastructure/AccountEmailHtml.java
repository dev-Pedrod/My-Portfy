package com.myportfy.email.infrastructure;

import static com.myportfy.email.infrastructure.EmailHtmlTemplate.fallbackLink;
import static com.myportfy.email.infrastructure.EmailHtmlTemplate.greeting;
import static com.myportfy.email.infrastructure.EmailHtmlTemplate.note;
import static com.myportfy.email.infrastructure.EmailHtmlTemplate.paragraph;

/**
 * Corpos dos e-mails de conta (confirmação, senha, reativação, troca
 * de e-mail e exclusão) sobre a casca única do {@link EmailHtmlTemplate}
 * (#1058). Os textos e prazos são os de sempre: o link de ação virou
 * o botão da casca e o endereço puro segue como reserva abaixo dele.
 */
public final class AccountEmailHtml {

    private AccountEmailHtml() {}

    public static String buildEmailConfirmAccount(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Confirme sua conta",
                "Confirme sua conta no My-Portfy para começar a usar.",
                "",
                greeting(name) + paragraph("Por favor, clique no botão abaixo para confirmar sua conta:"),
                new EmailHtmlTemplate.Action("Confirme Agora", link),
                fallbackLink("O link expira em 20 minutos.", link) + note("Vejo você em breve"),
                "Você recebeu este e-mail porque uma conta foi criada no My-Portfy com este endereço.");
    }

    public static String buildEmailResetPassword(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Recupere sua conta",
                "Defina uma nova senha para a sua conta no My-Portfy.",
                "",
                greeting(name) + paragraph("Clique no botão abaixo para definir uma nova senha"),
                new EmailHtmlTemplate.Action("Definir nova senha", link),
                fallbackLink("Seu link expira em 10 minutos.", link) + note("Espero ter te ajudado"),
                "Você recebeu este e-mail porque pediram uma nova senha para a sua conta no My-Portfy.");
    }

    public static String buildEmailReactivateAccount(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Reative sua conta",
                "Sentimos sua falta: reative sua conta no My-Portfy.",
                "",
                greeting(name) + paragraph("Sentimos sua falta! Clique no botão abaixo para reativar sua conta:"),
                new EmailHtmlTemplate.Action("Reativar minha conta", link),
                fallbackLink("O link expira em 1 hora.", link)
                        + note("Se ele expirar, peça outro na tela de reativação. "
                                + "Você tem 30 dias a partir da exclusão para voltar.")
                        + note("Até já"),
                "Você recebeu este e-mail porque pediu a reativação da sua conta no My-Portfy.");
    }

    public static String buildEmailChangeRelease(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Libere a troca de e-mail",
                "Confirme a liberação para trocar o e-mail da sua conta.",
                "",
                greeting(name)
                        + paragraph("Você pediu para trocar o e-mail da sua conta. Clique no botão abaixo "
                                + "para liberar a troca: depois da liberação, o link de confirmação "
                                + "vai para o novo e-mail."),
                new EmailHtmlTemplate.Action("Liberar a troca", link),
                fallbackLink("O link expira em 1 hora.", link)
                        + note("Se você não pediu a troca, é só ignorar este e-mail: nada muda sem a liberação.")
                        + note("Até já"),
                "Você recebeu este e-mail porque pediram a troca de e-mail da sua conta no My-Portfy.");
    }

    public static String buildEmailChangeConfirmation(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Confirme seu novo e-mail",
                "Confirme o novo e-mail para concluir a troca na sua conta.",
                "",
                greeting(name)
                        + paragraph("Clique no botão abaixo para confirmar o novo e-mail da sua conta: "
                                + "a troca só vale depois deste clique."),
                new EmailHtmlTemplate.Action("Confirmar novo e-mail", link),
                fallbackLink("O link expira em 1 hora.", link)
                        + note("Se você não pediu a troca, é só ignorar este e-mail.")
                        + note("Até já"),
                "Você recebeu este e-mail porque pediram a troca de e-mail da sua conta no My-Portfy.");
    }

    public static String buildEmailAccountDeleted(String frontBaseUrl, String name, String link) {
        return EmailHtmlTemplate.page(
                frontBaseUrl,
                "Sua conta foi excluída",
                "Sua conta foi excluída. Você tem 30 dias para voltar.",
                "",
                greeting(name)
                        + paragraph("Sua conta foi excluída e suas publicações foram apagadas. "
                                + "Se foi sem querer, você tem 30 dias para voltar: "
                                + "é só pedir o link de reativação pelo botão abaixo."),
                new EmailHtmlTemplate.Action("Reativar minha conta", link),
                fallbackLink(null, link)
                        + note("Depois desse prazo, a exclusão é definitiva e seu @ e seu e-mail "
                                + "voltam a ficar disponíveis.")
                        + note("Obrigado por ter feito parte"),
                "Você recebeu este e-mail porque sua conta no My-Portfy foi excluída.");
    }
}
