package com.myportfy.shared.mentions;

import java.text.Normalizer;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Extrai #hashtags e @menções do texto puro, sem tocar em e-mails/URLs. */
public final class TextTags {
    private static final Pattern HASHTAG =
            Pattern.compile("(?<![\\p{L}\\p{N}_])#([\\p{L}][\\p{L}\\p{N}_-]*)");
    private static final Pattern MENTION =
            Pattern.compile("(?<![\\p{L}\\p{N}._%+-])@([A-Za-z0-9][A-Za-z0-9._-]{1,30})");

    private TextTags() {}

    public static Set<String> hashtags(String plainText) {
        return extract(HASHTAG, plainText);
    }

    public static Set<String> mentions(String plainText) {
        Set<String> found = extract(MENTION, plainText);
        found.removeIf(name -> name.endsWith(".") || name.endsWith("-"));
        return found;
    }

    private static Set<String> extract(Pattern pattern, String text) {
        Set<String> found = new LinkedHashSet<>();
        if (text == null || text.isBlank()) return found;
        Matcher matcher = pattern.matcher(text);
        while (matcher.find() && found.size() < 10) {
            found.add(matcher.group(1));
        }
        return found;
    }

    /** Comparação de categoria: sem acento, sem caixa, separadores fora. */
    public static String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]", "");
    }
}
