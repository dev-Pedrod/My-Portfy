package com.myportfy.email.infrastructure;

/** Templates HTML dos e-mails de conta (confirmação, senha, reativação). */
public final class AccountEmailHtml {

    private AccountEmailHtml() {}

    public static String buildEmailConfirmAccount(String name, String link) {
        return EmailHtmlTemplate.page(
                "Confirme sua conta",
                " "
                        + name
                        + ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Por favor, cl"
                        + "ique no link abaixo para confirmar sua conta: </p><blockquote style=\"Margin:0 0 20px 0;border-l"
                        + "eft:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Ma"
                        + "rgin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Confirme Agora</a> </p></blockquote>\n O link expira em 20 minutos. <p>Vejo você em breve");
    }

    public static String buildEmailResetPassword(String name, String link) {
        return EmailHtmlTemplate.page(
                "Recupere sua conta",
                " "
                        + name
                        + ",</p>            <p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> C"
                        + "lique no link abaixo para definir uma nova senha </p>            <blockquote style=\"Margin:0 0 "
                        + "20px 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px"
                        + "\"><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Definir nova senha</a> </p></blockquote>\n Seu link expira em 10 minutos.            <p>Esper"
                        + "o ter te ajudado");
    }

    public static String buildEmailReactivateAccount(String name, String link) {
        return EmailHtmlTemplate.page(
                "Reative sua conta",
                " "
                        + name
                        + ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Sentimos sua falta! Clique no link abaixo para reativar sua conta: </p><blockquote style=\"Margin:0 0 20px 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Reativar minha conta</a> </p></blockquote>\n O link expira em 1 hora. Se ele expirar, peca outro na tela de reativacao — voce tem 30 dias a partir da exclusao para voltar. <p>Ate ja");
    }

    public static String buildEmailChangeRelease(String name, String link) {
        return EmailHtmlTemplate.page(
                "Libere a troca de e-mail",
                " "
                        + name
                        + ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Você pediu para trocar o e-mail da sua conta. Clique no link abaixo para liberar a troca: depois da liberação, o link de confirmação vai para o novo e-mail. </p><blockquote style=\"Margin:0 0 20px 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Liberar a troca</a> </p></blockquote>\n O link expira em 1 hora. Se você não pediu a troca, é só ignorar este e-mail: nada muda sem a liberação. <p>Até já");
    }

    public static String buildEmailChangeConfirmation(String name, String link) {
        return EmailHtmlTemplate.page(
                "Confirme seu novo e-mail",
                " "
                        + name
                        + ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Clique no link abaixo para confirmar o novo e-mail da sua conta: a troca só vale depois deste clique. </p><blockquote style=\"Margin:0 0 20px 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Confirmar novo e-mail</a> </p></blockquote>\n O link expira em 1 hora. Se você não pediu a troca, é só ignorar este e-mail. <p>Até já");
    }

    public static String buildEmailAccountDeleted(String name, String link) {
        return EmailHtmlTemplate.page(
                "Sua conta foi excluida",
                " "
                        + name
                        + ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Sua conta foi excluida e suas publicacoes foram apagadas. Se foi sem querer, voce tem 30 dias para voltar: e so pedir o link de reativacao na tela abaixo. Depois desse prazo, a exclusao e definitiva e seu @ e seu e-mail voltam a ficar disponiveis. </p><blockquote style=\"Margin:0 0 20px 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Reativar minha conta</a> </p></blockquote>\n <p>Obrigado por ter feito parte");
    }
}
