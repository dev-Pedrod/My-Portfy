package com.myportfy.email.infrastructure;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Versão em texto puro dos e-mails da casca (#1219): todo e-mail sai
 * com a parte de texto além do HTML, para o cliente que não renderiza
 * HTML e para a prévia da caixa de entrada não nascer do HTML cru.
 *
 * <p>A conversão é determinística porque o HTML é gerado por nós
 * ({@link EmailHtmlTemplate} e os cartões do resumo): some a prévia
 * oculta e as imagens, link vira "rótulo (endereço)" (ou só o
 * endereço quando o rótulo já é o endereço, como no link puro de
 * reserva), fim de bloco vira quebra de linha e as entidades voltam
 * a ser caracteres.
 */
public final class EmailPlainText {

    private static final Pattern HIDDEN_PREHEADER =
            Pattern.compile("<span style=\"display:none[^>]*>.*?</span>", Pattern.DOTALL);
    private static final Pattern LINK_TAG = Pattern.compile("<link[^>]*>");
    private static final Pattern IMAGE = Pattern.compile("<img[^>]*>");
    private static final Pattern ANCHOR = Pattern.compile("<a[^>]*href=\"([^\"]*)\"[^>]*>(.*?)</a>", Pattern.DOTALL);
    private static final Pattern BLOCK_END = Pattern.compile("</(p|h1|tr|table|div)>", Pattern.CASE_INSENSITIVE);
    private static final Pattern CELL_END = Pattern.compile("</td>", Pattern.CASE_INSENSITIVE);
    private static final Pattern ANY_TAG = Pattern.compile("<[^>]+>");
    private static final Pattern SPACES = Pattern.compile("[ \\t]+");
    private static final Pattern BLANK_LINES = Pattern.compile("\\n{3,}");

    private EmailPlainText() {}

    public static String fromHtml(String html) {
        if (html == null || html.isBlank()) {
            return "";
        }
        String text = HIDDEN_PREHEADER.matcher(html).replaceAll("");
        text = LINK_TAG.matcher(text).replaceAll("");
        text = IMAGE.matcher(text).replaceAll("");
        text = expandAnchors(text);
        text = BLOCK_END.matcher(text).replaceAll("\n");
        text = CELL_END.matcher(text).replaceAll(" ");
        text = ANY_TAG.matcher(text).replaceAll("");
        text = unescape(text);
        return normalize(text);
    }

    /** Link clicável vira rótulo + endereço; rótulo que já é o endereço não duplica. */
    private static String expandAnchors(String html) {
        Matcher matcher = ANCHOR.matcher(html);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String url = matcher.group(1);
            String label = ANY_TAG.matcher(matcher.group(2)).replaceAll("").trim();
            String replacement = label.isEmpty() || label.equals(url) ? url : label + " (" + url + ")";
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String unescape(String text) {
        return text.replace("&rarr;", "→")
                .replace("&middot;", "·")
                .replace("&copy;", "©")
                .replace("&zwnj;", "")
                .replace("&nbsp;", " ")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&amp;", "&");
    }

    private static String normalize(String text) {
        StringBuilder out = new StringBuilder();
        for (String line : text.split("\n", -1)) {
            out.append(SPACES.matcher(line).replaceAll(" ").trim()).append('\n');
        }
        return BLANK_LINES.matcher(out.toString()).replaceAll("\n\n").trim();
    }
}
