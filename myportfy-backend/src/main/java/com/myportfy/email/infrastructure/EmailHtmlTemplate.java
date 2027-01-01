package com.myportfy.email.infrastructure;

import java.time.Year;

/**
 * Casca HTML única dos e-mails (#1058), com a cara do site: cartão
 * branco de até 600px (raio 16px, borda #DDE7E2) sobre o fundo
 * #EEF3F1, logo de verdade no cabeçalho com a linha verde-menta,
 * título em Montserrat 700, corpo em Open Sans, botão de ação
 * verde-menta com texto navy e rodapé claro igual ao do site (marca
 * M + © à esquerda, Termos · Privacidade à direita), com a linha
 * miúda fora do cartão explicando por que o e-mail chegou.
 *
 * <p>Tudo em tabelas com estilo inline (cliente de e-mail ignora CSS
 * externo e JavaScript). Cliente de e-mail também não renderiza SVG,
 * então as únicas imagens são PNGs hospedados no front, na pasta
 * pública {@code /email/}: a logo, a marca M e o sino do resumo. As
 * fontes web (Montserrat/Open Sans) entram por link com pilha de
 * reserva Helvetica/Arial: quem não carrega fonte web cai na reserva
 * sem quebrar o layout.
 */
public final class EmailHtmlTemplate {

    public static final String FONT_TITLE = "Montserrat,Helvetica,Arial,sans-serif";
    public static final String FONT_BODY = "'Open Sans',Helvetica,Arial,sans-serif";

    private static final String BACKGROUND = "#EEF3F1";
    private static final String CARD_BORDER = "#DDE7E2";
    private static final String NAVY = "#101522";
    private static final String MINT = "#A0F3D0";
    private static final String NOTE_TEXT = "#4A5568";
    private static final String FOOTER_TEXT = "#5B6B64";
    private static final String FOOTER_SEPARATOR = "#9DB3AA";
    private static final String REASON_TEXT = "#71807A";

    private EmailHtmlTemplate() {}

    /** Ação principal do e-mail: vira o botão menta da casca. */
    public record Action(String label, String url) {}

    /**
     * Monta a página inteira. {@code preheader} é a prévia que a
     * caixa de entrada mostra ao lado do assunto (#1219): sem ela,
     * o cliente monta a prévia com o primeiro texto do HTML e ela
     * sai quebrada. {@code headerExtraHtml} é o bloco à direita da
     * logo (o sino do resumo de notificações; vazio nos e-mails de
     * conta), {@code bodyHtml} traz saudação e textos de abertura,
     * {@code notesHtml} os textos miúdos depois do botão (expiração,
     * link puro de reserva, despedida) e {@code reasonLine} a
     * explicação fora do cartão.
     */
    public static String page(
            String frontBaseUrl,
            String title,
            String preheader,
            String headerExtraHtml,
            String bodyHtml,
            Action action,
            String notesHtml,
            String reasonLine) {
        String base = frontBaseUrl == null ? "" : frontBaseUrl.replaceAll("/+$", "");
        StringBuilder html = new StringBuilder();
        html.append("<div style=\"margin:0;padding:0;background:")
                .append(BACKGROUND)
                .append("\">\n")
                .append("<link href=\"https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700"
                        + "&family=Open+Sans:wght@400;600;700&display=swap\" rel=\"stylesheet\" type=\"text/css\">\n")
                .append("<span style=\"display:none;font-size:1px;color:")
                .append(BACKGROUND)
                .append(";max-height:0;overflow:hidden\">")
                .append(escape(preheader))
                // Preenchimento invisível: empurra o conteúdo real
                // para fora da prévia quando ela é mais longa que o
                // texto.
                .append("&zwnj;&nbsp;".repeat(12))
                .append("</span>\n")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                        + " bgcolor=\"")
                .append(BACKGROUND)
                .append("\" style=\"border-collapse:collapse;background:")
                .append(BACKGROUND)
                .append("\">\n<tr>\n<td align=\"center\" style=\"padding:32px 16px 40px\">\n")
                .append("<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                        + " bgcolor=\"#FFFFFF\" style=\"border-collapse:separate;width:100%;max-width:600px;"
                        + "background:#ffffff;border:1px solid ")
                .append(CARD_BORDER)
                .append(";border-radius:16px\">\n")
                .append(header(base, headerExtraHtml))
                .append("<tr>\n<td style=\"padding:20px 36px 0\">\n")
                .append("<div style=\"height:3px;background:")
                .append(MINT)
                .append(";border-radius:2px;font-size:0;line-height:0\">&nbsp;</div>\n")
                .append("</td>\n</tr>\n")
                .append("<tr>\n<td style=\"padding:28px 36px 8px;font-family:")
                .append(FONT_BODY)
                .append(";color:")
                .append(NAVY)
                .append("\">\n")
                .append("<h1 style=\"margin:0 0 14px;font-family:")
                .append(FONT_TITLE)
                .append(";font-size:24px;font-weight:700;color:")
                .append(NAVY)
                .append("\">")
                .append(escape(title))
                .append("</h1>\n")
                .append(bodyHtml)
                .append("\n</td>\n</tr>\n");
        if (action != null) {
            html.append(actionRow(action));
        }
        if (notesHtml != null && !notesHtml.isBlank()) {
            html.append("<tr>\n<td style=\"padding:24px 36px 28px;font-family:")
                    .append(FONT_BODY)
                    .append(";color:")
                    .append(NOTE_TEXT)
                    .append("\">\n")
                    .append(notesHtml)
                    .append("\n</td>\n</tr>\n");
        }
        html.append(footer(base))
                .append("</table>\n")
                .append("<p style=\"margin:16px auto 0;max-width:600px;text-align:center;font-family:")
                .append(FONT_BODY)
                .append(";font-size:12px;line-height:18px;color:")
                .append(REASON_TEXT)
                .append("\">")
                .append(escape(reasonLine))
                .append("</p>\n")
                .append("</td>\n</tr>\n</table>\n</div>");
        return html.toString();
    }

    private static String header(String base, String headerExtraHtml) {
        String logo = "<img src=\"" + base + "/email/logo.png\" alt=\"My-Portfy\" height=\"30\""
                + " style=\"display:block;height:30px;width:auto\">";
        StringBuilder header = new StringBuilder("<tr>\n<td style=\"padding:26px 36px 0\">\n");
        if (headerExtraHtml == null || headerExtraHtml.isBlank()) {
            header.append(logo);
        } else {
            header.append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\""
                            + " border=\"0\" style=\"border-collapse:collapse\">\n<tr>\n<td>")
                    .append(logo)
                    .append("</td>\n<td align=\"right\">")
                    .append(headerExtraHtml)
                    .append("</td>\n</tr>\n</table>");
        }
        return header.append("\n</td>\n</tr>\n").toString();
    }

    /** Botão menta centrado: célula com o fundo e âncora com o respiro (técnica à prova de cliente de e-mail). */
    private static String actionRow(Action action) {
        return "<tr>\n<td align=\"center\" style=\"padding:10px 36px 0\">\n"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                + " style=\"border-collapse:separate\">\n<tr>\n"
                + "<td bgcolor=\"" + MINT + "\" style=\"background:" + MINT
                + ";border-radius:10px;text-align:center\">\n"
                + "<a href=\"" + escape(action.url()) + "\" style=\"display:inline-block;padding:14px 34px;"
                + "font-family:" + FONT_TITLE + ";font-size:16px;font-weight:700;color:" + NAVY
                + ";text-decoration:none\">" + escape(action.label()) + "</a>\n"
                + "</td>\n</tr>\n</table>\n</td>\n</tr>\n";
    }

    private static String footer(String base) {
        return "<tr>\n<td style=\"border-top:1px solid " + CARD_BORDER + ";padding:18px 36px\">\n"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
                + " style=\"border-collapse:collapse\">\n<tr>\n"
                + "<td style=\"font-family:" + FONT_BODY + ";font-size:13px;color:" + FOOTER_TEXT
                + ";vertical-align:middle\">\n"
                + "<img src=\"" + base + "/email/logo-m.png\" alt=\"\" height=\"15\""
                + " style=\"display:inline-block;height:15px;width:auto;vertical-align:-2px\">"
                + "&nbsp;&copy; " + Year.now().getValue() + " My-Portfy</td>\n"
                + "<td align=\"right\" style=\"font-family:" + FONT_BODY + ";font-size:13px;vertical-align:middle\">\n"
                + "<a href=\"" + base + "/termos\" style=\"color:" + FOOTER_TEXT + ";text-decoration:none\">Termos</a>"
                + "<span style=\"color:" + FOOTER_SEPARATOR + "\">&nbsp;&middot;&nbsp;</span>"
                + "<a href=\"" + base + "/privacidade\" style=\"color:" + FOOTER_TEXT
                + ";text-decoration:none\">Privacidade</a></td>\n"
                + "</tr>\n</table>\n</td>\n</tr>\n";
    }

    /** Saudação de abertura do corpo, no padrão dos prints aprovados. */
    public static String greeting(String name) {
        String trimmed = name == null ? "" : name.trim();
        return "<p style=\"margin:0 0 16px;font-size:16px;line-height:24px\">Olá"
                + (trimmed.isEmpty() ? "" : ", " + escape(trimmed))
                + "!</p>";
    }

    /** Parágrafo de corpo (16px, navy). */
    public static String paragraph(String text) {
        return "<p style=\"margin:0 0 16px;font-size:16px;line-height:24px\">" + escape(text) + "</p>";
    }

    /** Parágrafo miúdo (14px) da área depois do botão. */
    public static String note(String text) {
        return "<p style=\"margin:0 0 8px;font-size:14px;line-height:21px\">" + escape(text) + "</p>";
    }

    /**
     * Bloco do link puro de reserva: a frase de expiração (quando o
     * link tem prazo) seguida do "se o botão não funcionar" e do
     * endereço em texto puro, para copiar e colar.
     */
    public static String fallbackLink(String expiryText, String url) {
        String lead = (expiryText == null || expiryText.isBlank() ? "" : escape(expiryText) + " ")
                + "Se o botão não funcionar, copie e cole este endereço no navegador:";
        return note(lead)
                + "<p style=\"margin:0 0 16px;font-size:13px;line-height:19px;word-break:break-all\">"
                + "<a href=\"" + escape(url) + "\" style=\"color:" + NAVY + ";text-decoration:underline\">"
                + escape(url) + "</a></p>";
    }

    public static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
