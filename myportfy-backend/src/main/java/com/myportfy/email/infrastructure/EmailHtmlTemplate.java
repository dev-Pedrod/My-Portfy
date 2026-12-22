package com.myportfy.email.infrastructure;

/**
 * Casca HTML única dos e-mails de conta: cabeçalho com o título,
 * barra verde-menta e a tabela de conteúdo. Cada template entra
 * só com o título e o corpo, sem repetir a casca.
 */
public final class EmailHtmlTemplate {

    private EmailHtmlTemplate() {}

    public static String page(String title, String bodyHtml) {
        return "<div style=\"font-family:Helvetica,Arial,sans-serif;font-size:16px;margin:0;color:#0b0c0c\">\n\n"
                + "<span style=\"display:none;font-size:1px;color:#fff;max-height:0\"></span>\n\n  <table role=\"pr"
                + "esentation\" width=\"100%\" style=\"border-collapse:collapse;min-width:100%;width:100%!important"
                + "\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n    <tbody><tr>\n      <td width=\"100%\" "
                + "height=\"53\" bgcolor=\"#0b0c0c\">\n        \n        <table role=\"presentation\" width=\"100%"
                + "\" style=\"border-collapse:collapse;max-width:580px\" cellpadding=\"0\" cellspacing=\"0\" border"
                + "=\"0\" align=\"center\">\n          <tbody><tr>\n            <td width=\"70\" bgcolor=\"#0b0c0c"
                + "\" valign=\"middle\">\n                <table role=\"presentation\" cellpadding=\"0\" cellspacin"
                + "g=\"0\" border=\"0\" style=\"border-collapse:collapse\">\n                  <tbody><tr>\n       "
                + "             <td style=\"padding-left:10px\">\n                  \n                    </td>\n  "
                + "                  <td style=\"font-size:28px;line-height:1.315789474;Margin-top:4px;padding-left"
                + ":10px\">\n                      <span style=\"font-family:Helvetica,Arial,sans-serif;font-weight"
                + ":700;color:#ffffff;text-decoration:none;vertical-align:top;display:inline-block\">"
                + title
                + "</span>\n                    </td>\n                  </tr>\n                </tbody></table>\n "
                + "             </a>\n            </td>\n          </tr>\n        </tbody></table>\n        \n     "
                + " </td>\n    </tr>\n  </tbody></table>\n  <table role=\"presentation\" class=\"m_-618690499228780"
                + "5515content\" align=\"center\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-c"
                + "ollapse:collapse;max-width:580px;width:100%!important\" width=\"100%\">\n    <tbody><tr>\n      "
                + "<td width=\"10\" height=\"10\" valign=\"middle\"></td>\n      <td>\n        \n                <t"
                + "able role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style"
                + "=\"border-collapse:collapse\">\n                  <tbody><tr>\n                    <td bgcolor="
                + "\"#A0F3D0\" width=\"100%\" height=\"10\"></td>\n                  </tr>\n                </tbody"
                + "></table>\n        \n      </td>\n      <td width=\"10\" valign=\"middle\" height=\"10\"></td>\n"
                + "    </tr>\n  </tbody></table>\n\n\n\n  <table role=\"presentation\" class=\"m_-61869049922878055"
                + "15content\" align=\"center\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-col"
                + "lapse:collapse;max-width:580px;width:100%!important\" width=\"100%\">\n    <tbody><tr>\n      <t"
                + "d height=\"30\"><br></td>\n    </tr>\n    <tr>\n      <td width=\"10\" valign=\"middle\"><br></t"
                + "d>\n      <td style=\"font-family:Helvetica,Arial,sans-serif;font-size:19px;line-height:1.315789"
                + "474;max-width:560px\">\n        \n            <p style=\"Margin:0 0 20px 0;font-size:19px;line-h"
                + "eight:25px;color:#0b0c0c\">Olá"
                + bodyHtml
                + "</p>        \n      </td>\n      <td width=\"10\" valign=\"middle\"><br></td>\n    </tr>\n    <t"
                + "r>\n      <td height=\"30\"><br></td>\n    </tr>\n  </tbody></table><div class=\"yj6qo\"></div><"
                + "div class=\"adL\">\n\n</div></div>";
    }
}
