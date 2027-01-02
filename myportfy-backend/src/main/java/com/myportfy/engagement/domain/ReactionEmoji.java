package com.myportfy.engagement.domain;

import com.ibm.icu.lang.UCharacter;
import com.ibm.icu.lang.UProperty;
import com.ibm.icu.text.BreakIterator;
import com.ibm.icu.util.ULocale;
import com.myportfy.shared.domain.InvalidReactionEmojiException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * O emoji de uma reação (#855): o banco guarda o próprio grafema, não
 * mais um nome de enum. Um {@code ReactionEmoji} é, por construção,
 * um único cluster de grafema que é emoji de verdade (sequência RGI:
 * base pictográfica com modificador de tom, bandeira, keycap,
 * sequência ZWJ ou sequência de tags) — validado uma vez, aqui, com o
 * ICU4J; post e comentário usam o mesmo valor.
 *
 * <p>Canonização na escrita: a base que admite o seletor de variação
 * emoji (VS16, U+FE0F) e veio sem ele ganha o VS16 — U+2764 vira U+2764 U+FE0F. Sem
 * isso o mesmo emoji racharia em dois baldes no agrupamento, conforme
 * o teclado de quem reagiu. Teto duro de 32 bytes em UTF-8 depois de
 * canonizar (a coluna é varchar(32) em caracteres; a sequência ZWJ
 * mais longa em uso real fica abaixo disso).</p>
 */
public record ReactionEmoji(String value) {

    public static final int MAX_UTF8_BYTES = 32;

    private static final int VS16 = 0xFE0F;
    private static final int ZWJ = 0x200D;
    private static final int KEYCAP_MARK = 0x20E3;
    private static final int CANCEL_TAG = 0xE007F;
    private static final int TAG_FIRST = 0xE0020;
    private static final int TAG_LAST = 0xE007E;
    private static final int REGIONAL_FIRST = 0x1F1E6;
    private static final int REGIONAL_LAST = 0x1F1FF;

    public ReactionEmoji {
        value = validateAndCanonicalize(value);
    }

    /** O emoji validado e canonizado, ou {@link InvalidReactionEmojiException}. */
    public static ReactionEmoji parse(String raw) {
        return new ReactionEmoji(raw);
    }

    /** Como {@link #parse}, sem exceção: vazio quando o texto não é um emoji válido. */
    public static Optional<ReactionEmoji> tryParse(String raw) {
        try {
            return Optional.of(new ReactionEmoji(raw));
        } catch (InvalidReactionEmojiException invalid) {
            return Optional.empty();
        }
    }

    private static String validateAndCanonicalize(String raw) {
        if (raw == null || raw.isBlank() || !isSingleGrapheme(raw)) {
            throw new InvalidReactionEmojiException();
        }
        int[] codePoints = raw.codePoints().toArray();
        String canonical = canonicalForm(codePoints);
        if (canonical == null || canonical.getBytes(StandardCharsets.UTF_8).length > MAX_UTF8_BYTES) {
            throw new InvalidReactionEmojiException();
        }
        return canonical;
    }

    /** A string inteira é um cluster de grafema só (UAX #29, via ICU). */
    private static boolean isSingleGrapheme(String raw) {
        BreakIterator iterator = BreakIterator.getCharacterInstance(ULocale.ROOT);
        iterator.setText(raw);
        return iterator.first() == 0 && iterator.next() == raw.length() && iterator.next() == BreakIterator.DONE;
    }

    /**
     * A forma canônica do grafema, ou {@code null} quando ele não é
     * uma sequência emoji válida. As formas seguem a gramática das
     * sequências RGI: bandeira, keycap, sequência de tags ou unidades
     * pictográficas ligadas por ZWJ.
     */
    private static String canonicalForm(int[] codePoints) {
        if (isFlag(codePoints) || isTagSequence(codePoints)) {
            return new String(codePoints, 0, codePoints.length);
        }
        if (isKeycap(codePoints)) {
            return keycapCanonical(codePoints);
        }
        return zwjSequenceCanonical(codePoints);
    }

    private static boolean isFlag(int[] codePoints) {
        return codePoints.length == 2 && isRegional(codePoints[0]) && isRegional(codePoints[1]);
    }

    private static boolean isRegional(int codePoint) {
        return codePoint >= REGIONAL_FIRST && codePoint <= REGIONAL_LAST;
    }

    private static boolean isKeycap(int[] codePoints) {
        int last = codePoints.length - 1;
        if (last < 1 || codePoints[last] != KEYCAP_MARK) return false;
        int base = codePoints[0];
        if (!(base == '#' || base == '*' || (base >= '0' && base <= '9'))) return false;
        return codePoints.length == 2 || (codePoints.length == 3 && codePoints[1] == VS16);
    }

    private static String keycapCanonical(int[] codePoints) {
        // A forma completa do keycap carrega o VS16 antes da marca:
        // "1" + U+20E3 e "1" + VS16 + U+20E3 são o mesmo emoji.
        StringBuilder canonical = new StringBuilder().appendCodePoint(codePoints[0]);
        canonical.appendCodePoint(VS16);
        return canonical.appendCodePoint(KEYCAP_MARK).toString();
    }

    private static boolean isTagSequence(int[] codePoints) {
        if (codePoints.length < 3 || codePoints[codePoints.length - 1] != CANCEL_TAG) return false;
        if (!isEmojiBase(codePoints[0])) return false;
        for (int i = 1; i < codePoints.length - 1; i++) {
            if (codePoints[i] < TAG_FIRST || codePoints[i] > TAG_LAST) return false;
        }
        return true;
    }

    /**
     * Unidades pictográficas ligadas por ZWJ (uma unidade só, sem
     * ZWJ, é o caso comum). Unidade: base + VS16 opcional + modificador
     * de tom opcional. Base solitária que é emoji de apresentação
     * textual ganha o VS16 na canonização — inclusive dentro da
     * sequência (U+2764 solto no meio da sequência de coração com fogo).
     */
    private static String zwjSequenceCanonical(int[] codePoints) {
        StringBuilder canonical = new StringBuilder();
        int unitStart = 0;
        for (int i = 0; i <= codePoints.length; i++) {
            if (i < codePoints.length && codePoints[i] != ZWJ) continue;
            String unit = unitCanonical(codePoints, unitStart, i);
            if (unit == null) return null;
            if (canonical.length() > 0) canonical.appendCodePoint(ZWJ);
            canonical.append(unit);
            unitStart = i + 1;
        }
        return canonical.toString();
    }

    private static String unitCanonical(int[] codePoints, int from, int to) {
        int length = to - from;
        if (length < 1 || length > 3 || !isEmojiBase(codePoints[from])) return null;
        int index = from + 1;
        boolean hasVs16 = index < to && codePoints[index] == VS16;
        if (hasVs16) index++;
        // Tom de pele só pendura em base que o admite (Emoji_Modifier_Base):
        // Coração com tom, ou o sinal de copyright com tom, não são sequências emoji.
        boolean hasModifier = index < to && isModifier(codePoints[index]) && isModifierBase(codePoints[from]);
        if (hasModifier) index++;
        if (index != to) return null;
        StringBuilder unit = new StringBuilder().appendCodePoint(codePoints[from]);
        // A canonização insere o VS16 em toda base de apresentação
        // textual, com ou sem modificador: o dedo para cima com tom, com ou sem VS16, é o mesmo
        // emoji e caem no mesmo balde.
        if (hasVs16 || !hasBinary(codePoints[from], UProperty.EMOJI_PRESENTATION)) {
            unit.appendCodePoint(VS16);
        }
        if (hasModifier) unit.appendCodePoint(codePoints[from + length - 1]);
        return unit.toString();
    }

    /**
     * Base de unidade: pictográfica de verdade (Emoji +
     * Extended_Pictographic), nunca um modificador solto — tom de
     * pele sozinho não é reação. Codepoint pictográfico ainda não
     * atribuído (Emoji = não) fica de fora: só emoji vigente passa.
     */
    private static boolean isEmojiBase(int codePoint) {
        return hasBinary(codePoint, UProperty.EMOJI)
                && hasBinary(codePoint, UProperty.EXTENDED_PICTOGRAPHIC)
                && !isModifier(codePoint);
    }

    private static boolean isModifier(int codePoint) {
        return hasBinary(codePoint, UProperty.EMOJI_MODIFIER);
    }

    private static boolean isModifierBase(int codePoint) {
        return hasBinary(codePoint, UProperty.EMOJI_MODIFIER_BASE);
    }

    private static boolean hasBinary(int codePoint, int property) {
        return UCharacter.hasBinaryProperty(codePoint, property);
    }
}
