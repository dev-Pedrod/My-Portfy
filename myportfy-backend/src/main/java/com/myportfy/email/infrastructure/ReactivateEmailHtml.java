package com.myportfy.email.infrastructure;

/** Template HTML do e-mail de reativação de conta. */
public final class ReactivateEmailHtml {

    private ReactivateEmailHtml() {}

    public static String buildEmailReactivateUser(String link) {
        return EmailHtmlTemplate.page(
                "Reative sua conta",
                ",</p><p style=\"Margin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> Por favor, cl"
                        + "ique no link abaixo para reativar sua conta: </p><blockquote style=\"Margin:0 0 20px 0;border-le"
                        + "ft:10px solid #b1b4b6;padding:15px 0 0.1px 15px;font-size:19px;line-height:25px\"><p style=\"Mar"
                        + "gin:0 0 20px 0;font-size:19px;line-height:25px;color:#0b0c0c\"> <a href=\""
                        + link
                        + "\">Reativar Agora</a> </p></blockquote>\n O link expira em 30 minutos. <p>Vejo você em breve");
    }
}
