package com.myportfy.shared.richtext;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Texto rico leve no formato versionado {@code rich:v1:<html>}.
 * Valores sem o prefixo são texto puro legado e passam intactos.
 * Com o prefixo, só tags da whitelist sobrevivem, sem atributos
 * além de href http/https/mailto — a mesma regra do front, aplicada
 * de novo aqui para nada perigoso ser persistido via API direta.
 */
public final class RichTextSanitizer {

    public static final String PREFIX = "rich:v1:";

    private static final Set<String> ALLOWED = Set.of(
            "p", "br", "strong", "em", "u", "s", "h3", "h4",
            "ul", "ol", "li", "blockquote", "a");
    private static final Map<String, String> ALIASES = Map.of(
            "b", "strong", "i", "em", "div", "p",
            "h1", "h3", "h2", "h3", "h5", "h4", "h6", "h4");
    private static final Set<String> DROP_WITH_CONTENT = Set.of(
            "script", "style", "iframe", "object", "embed", "form");
    private static final Pattern TAG = Pattern.compile(
            "<\\s*(/?)\\s*([a-zA-Z][a-zA-Z0-9]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>");
    private static final Pattern HREF = Pattern.compile(
            "(?i)href\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))");

    private RichTextSanitizer() {
    }

    public static boolean isRich(String value) {
        return value != null && value.startsWith(PREFIX);
    }

    /** Sanitiza se for texto rico; texto puro legado volta como veio. */
    public static String sanitize(String value) {
        if (!isRich(value)) {
            return value;
        }
        String html = value.substring(PREFIX.length());
        StringBuilder out = new StringBuilder(PREFIX);
        Matcher matcher = TAG.matcher(html);
        int cursor = 0;
        String dropping = null;
        Deque<String> open = new ArrayDeque<>();
        while (matcher.find()) {
            if (dropping == null) {
                out.append(escapeText(html.substring(cursor, matcher.start())));
            }
            cursor = matcher.end();
            boolean closing = !matcher.group(1).isEmpty();
            String tag = matcher.group(2).toLowerCase(Locale.ROOT);
            if (dropping != null) {
                if (closing && tag.equals(dropping)) {
                    dropping = null;
                }
                continue;
            }
            if (DROP_WITH_CONTENT.contains(tag)) {
                if (!closing) {
                    dropping = tag;
                }
                continue;
            }
            tag = ALIASES.getOrDefault(tag, tag);
            if (!ALLOWED.contains(tag)) {
                continue;
            }
            if (closing) {
                // Fecha só o que foi aberto (link descartado não deixa
                // um </a> órfão) e equilibra tags aninhadas.
                if (open.contains(tag)) {
                    while (!open.isEmpty()) {
                        String top = open.pop();
                        out.append("</").append(top).append('>');
                        if (top.equals(tag)) {
                            break;
                        }
                    }
                }
                continue;
            }
            if (tag.equals("a")) {
                String href = safeHref(matcher.group(3));
                if (href == null) {
                    continue;
                }
                out.append("<a href=\"").append(escapeAttribute(href))
                        .append("\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">");
                open.push(tag);
            } else if (tag.equals("br")) {
                out.append("<br>");
            } else {
                out.append('<').append(tag).append('>');
                open.push(tag);
            }
        }
        if (dropping == null) {
            out.append(escapeText(html.substring(cursor)));
        }
        while (!open.isEmpty()) {
            out.append("</").append(open.pop()).append('>');
        }
        return out.toString();
    }

    /** Texto puro de um valor salvo (rico ou legado). */
    public static String plainText(String value) {
        if (value == null) return "";
        if (!isRich(value)) return value;
        String text = TAG.matcher(value.substring(PREFIX.length())).replaceAll(" ");
        return unescape(text).replaceAll("\\s+", " ").trim();
    }

    /** Comprimento do texto puro (formatação não conta no limite). */
    public static int plainLength(String value) {
        if (value == null) {
            return 0;
        }
        if (!isRich(value)) {
            return value.length();
        }
        String text = TAG.matcher(value.substring(PREFIX.length())).replaceAll(" ");
        return unescape(text).replaceAll("\\s+", " ").trim().length();
    }

    private static String safeHref(String attributes) {
        if (attributes == null) {
            return null;
        }
        Matcher matcher = HREF.matcher(attributes);
        if (!matcher.find()) {
            return null;
        }
        String href = matcher.group(1) != null ? matcher.group(1)
                : matcher.group(2) != null ? matcher.group(2) : matcher.group(3);
        href = unescape(href.trim());
        String lower = href.toLowerCase(Locale.ROOT);
        if ((lower.startsWith("http://") || lower.startsWith("https://"))
                && !href.contains(" ") && !href.contains("\"")) {
            return href;
        }
        if (lower.startsWith("mailto:") && href.contains("@")) {
            return href;
        }
        return null;
    }

    private static String escapeText(String text) {
        return unescape(text)
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }

    private static String escapeAttribute(String value) {
        return value.replace("&", "&amp;").replace("\"", "&quot;");
    }

    private static String unescape(String text) {
        return text.replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&nbsp;", " ")
                .replace("&amp;", "&");
    }
}
