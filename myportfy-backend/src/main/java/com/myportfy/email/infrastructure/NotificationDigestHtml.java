package com.myportfy.email.infrastructure;

import static com.myportfy.email.infrastructure.EmailHtmlTemplate.escape;
import static com.myportfy.email.infrastructure.EmailHtmlTemplate.greeting;
import static com.myportfy.email.infrastructure.EmailHtmlTemplate.paragraph;

/**
 * Template HTML do resumo de notificações, sobre a casca única do
 * {@link EmailHtmlTemplate} (#1058). Mostra só a notificação mais
 * recente; as demais viram o cartão tracejado "E mais N notificações".
 * No cabeçalho, à direita da logo, o sino igual ao da navbar (PNG,
 * porque cliente de e-mail não renderiza SVG nem fonte de ícone) com
 * o badge crimson do total de não lidas e o rótulo "Notificações";
 * sino, botão e "Ver todas" abrem o site já com o painel de
 * notificações aberto ({@code ?notifications=1}). É também o fallback
 * quando o template editável do Brevo não está configurado ou é
 * rejeitado.
 */
public final class NotificationDigestHtml {

    private NotificationDigestHtml() {}

    public record DigestItem(String text, String url) {}

    public static String buildNotificationDigest(
            String frontBaseUrl,
            String recipientName,
            DigestItem latest,
            int otherCount,
            int totalUnread,
            String notificationsUrl) {
        String base = frontBaseUrl == null ? "" : frontBaseUrl.replaceAll("/+$", "");
        String body = greeting(recipientName)
                + paragraph("Enquanto você estava fora, isto aconteceu na comunidade:")
                + cards(latest, otherCount, notificationsUrl);
        // Prévia da caixa de entrada (#1219): o texto da notificação
        // mais recente, nunca o número do badge nem o título crus.
        String preheader =
                latest != null && latest.text() != null && !latest.text().isBlank()
                        ? latest.text()
                        : "Você tem notificações não vistas no My-Portfy.";
        return EmailHtmlTemplate.page(
                base,
                "Suas notificações",
                preheader,
                bell(base, totalUnread, notificationsUrl),
                body,
                new EmailHtmlTemplate.Action("Ver minhas notificações", notificationsUrl),
                "",
                "Você recebeu este e-mail porque tem notificações não vistas no My-Portfy.");
    }

    private static String cards(DigestItem latest, int otherCount, String notificationsUrl) {
        StringBuilder cards = new StringBuilder(
                "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                        + " style=\"border-collapse:separate\">");
        if (latest != null) {
            cards.append("<tr><td style=\"padding:14px 18px;background:#F7FAF8;"
                            + "border:1px solid #E3E8E5;border-radius:14px\">"
                            + "<p style=\"margin:0;font-size:15px;line-height:22px;color:#101522\">")
                    .append(escape(latest.text()))
                    .append("</p>");
            if (latest.url() != null && !latest.url().isBlank()) {
                cards.append("<p style=\"margin:8px 0 0\"><a href=\"")
                        .append(escape(latest.url()))
                        .append("\" style=\"font-size:14px;font-weight:700;"
                                + "color:#0E7A4F;text-decoration:none\">Ver no My-Portfy &rarr;</a></p>");
            }
            cards.append("</td></tr>");
        }
        if (otherCount > 0) {
            if (latest != null) {
                cards.append("<tr><td height=\"10\"></td></tr>");
            }
            String noun = otherCount == 1 ? "notificação" : "notificações";
            cards.append("<tr><td style=\"padding:14px 18px;background:#EEF3F1;"
                            + "border:1px dashed #C9D6D0;border-radius:14px;text-align:center\">"
                            + "<p style=\"margin:0;font-size:15px;line-height:22px;color:#101522\">E mais <strong>")
                    .append(otherCount)
                    .append(' ')
                    .append(noun)
                    .append("</strong></p>")
                    .append("<p style=\"margin:6px 0 0\"><a href=\"")
                    .append(escape(notificationsUrl))
                    .append("\" style=\"font-size:14px;font-weight:700;"
                            + "color:#0E7A4F;text-decoration:none\">Ver todas &rarr;</a></p>")
                    .append("</td></tr>");
        }
        return cards.append("</table>").toString();
    }

    /**
     * Sino do cabeçalho: o glifo é o PNG hospedado no front e o badge
     * é uma pílula HTML ao lado dele, em tabela (o número muda a cada
     * envio, então não pode ir dentro da imagem). Nada de
     * posicionamento absoluto (#1219): cliente de e-mail não respeita
     * {@code position:absolute} de forma confiável e a bolinha caía
     * deslocada sobre o sino; a pílula ao lado e o rótulo embaixo
     * rendem igual em qualquer cliente.
     */
    private static String bell(String base, int totalUnread, String notificationsUrl) {
        String badge = totalUnread > 99 ? "99+" : String.valueOf(Math.max(totalUnread, 0));
        return "<a href=\"" + escape(notificationsUrl) + "\" style=\"text-decoration:none\">"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                + " style=\"border-collapse:separate\">"
                + "<tr><td style=\"vertical-align:middle\">"
                + "<img src=\"" + base + "/email/bell.png\" alt=\"\" width=\"21\" height=\"21\""
                + " style=\"display:block;width:21px;height:21px\">"
                + "</td><td width=\"6\" style=\"font-size:0;line-height:0\">&nbsp;</td>"
                + "<td style=\"vertical-align:middle\">"
                + "<span style=\"display:inline-block;min-width:20px;height:20px;"
                + "padding:0 5px;background:#DC143C;border-radius:999px;color:#ffffff;"
                + "font-family:" + EmailHtmlTemplate.FONT_BODY + ";font-size:11px;font-weight:700;"
                + "line-height:20px;text-align:center\">" + badge + "</span>"
                + "</td></tr>"
                + "<tr><td colspan=\"3\" align=\"center\" style=\"padding-top:2px;font-family:"
                + EmailHtmlTemplate.FONT_TITLE
                + ";font-size:12px;font-weight:600;color:#47536B\">Notificações</td></tr>"
                + "</table></a>";
    }
}
