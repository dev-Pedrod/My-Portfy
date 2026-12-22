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

    public static String buildEmailUpdatePassword(String name, String token) {
        return EmailHtmlTemplate.page(
                "Atualize sua senha",
                " "
                        + name
                        + ",</p>            <p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> C"
                        + "opie o token abaixo para atualizar sua senha: </p>            <blockquote style=\"Margin:0 0 20p"
                        + "x 0;border-left:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><"
                        + "p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\">"
                        + token
                        + "</p></blockquote>\n Seu token expira em 15 minutos.            <p>Vejo você em breve");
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
}
