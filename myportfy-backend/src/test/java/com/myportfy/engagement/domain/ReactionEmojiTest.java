package com.myportfy.engagement.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.shared.domain.InvalidReactionEmojiException;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.HttpStatus;

/**
 * Matriz da validacao do {@link ReactionEmoji} (#855): os casos
 * traiçoeiros da modelagem — tom de pele, bandeira, familia ZWJ,
 * canonizacao com VS16 (inclusive no meio da sequencia e no
 * keycap) e as rejeicoes (dois grafemas, texto, simbolo solto,
 * modificador solto, ZWJ nas pontas).
 */
class ReactionEmojiTest {

    static Stream<Arguments> validos() {
        return Stream.of(
                Arguments.of("\u2764\uFE0F", "\u2764\uFE0F"),
                Arguments.of("\u2764", "\u2764\uFE0F"),
                Arguments.of("\u26A1", "\u26A1"),
                Arguments.of("\uD83D\uDC4F", "\uD83D\uDC4F"),
                Arguments.of("\uD83D\uDCA1", "\uD83D\uDCA1"),
                Arguments.of("\uD83D\uDE02", "\uD83D\uDE02"),
                Arguments.of("\uD83D\uDD25", "\uD83D\uDD25"),
                Arguments.of("\uD83D\uDC4D\uD83C\uDFFD", "\uD83D\uDC4D\uD83C\uDFFD"),
                Arguments.of("\uD83C\uDDE7\uD83C\uDDF7", "\uD83C\uDDE7\uD83C\uDDF7"),
                Arguments.of(
                        "\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67",
                        "\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67"),
                Arguments.of("\u2764\u200D\uD83D\uDD25", "\u2764\uFE0F\u200D\uD83D\uDD25"),
                Arguments.of("1\uFE0F\u20E3", "1\uFE0F\u20E3"),
                Arguments.of("1\u20E3", "1\uFE0F\u20E3"),
                Arguments.of("#\uFE0F\u20E3", "#\uFE0F\u20E3"),
                Arguments.of(
                        "\uD83C\uDFF4\uDB40\uDC67\uDB40\uDC62\uDB40\uDC65\uDB40\uDC6E\uDB40\uDC67\uDB40\uDC7F",
                        "\uD83C\uDFF4\uDB40\uDC67\uDB40\uDC62\uDB40\uDC65\uDB40\uDC6E\uDB40\uDC67\uDB40\uDC7F"),
                Arguments.of("\u00A9", "\u00A9\uFE0F"),
                Arguments.of("\u2122", "\u2122\uFE0F"),
                Arguments.of("\u261D", "\u261D\uFE0F"),
                // Base de apresentação textual COM modificador: o
                // VS16 entra também aqui, senão ☝🏽 e ☝️🏽 viram
                // dois baldes do mesmo emoji.
                Arguments.of("\u261D\uD83C\uDFFD", "\u261D\uFE0F\uD83C\uDFFD"),
                // ✋ já tem apresentação emoji: o modificador
                // pendura direto, sem VS16 (forma RGI dele).
                Arguments.of("\u270B\uD83C\uDFFD", "\u270B\uD83C\uDFFD"),
                Arguments.of("\u261D\uFE0F\uD83C\uDFFD", "\u261D\uFE0F\uD83C\uDFFD"),
                Arguments.of("\uD83C\uDFF3", "\uD83C\uDFF3\uFE0F"),
                Arguments.of("\uD83C\uDFF3\uFE0F\u200D\uD83C\uDF08", "\uD83C\uDFF3\uFE0F\u200D\uD83C\uDF08"));
    }

    @ParameterizedTest
    @MethodSource("validos")
    void aceitaECanoniza(String entrada, String esperado) {
        assertThat(ReactionEmoji.parse(entrada).value()).isEqualTo(esperado);
        assertThat(ReactionEmoji.tryParse(entrada)).isPresent();
    }

    static Stream<String> invalidos() {
        return Stream.of(
                "\u2764\uFE0F\u2764\uFE0F",
                "a",
                "\u2764\uFE0Fa",
                "",
                " ",
                "1",
                "#",
                "\uD83C\uDFFD",
                "\uFE0F",
                "\u200D",
                "\uD83C\uDDE7",
                "\uD83D\uDE00\uD83D\uDE00",
                "ola",
                "\uD83D\uDC4D\uD83C\uDFFD\uFE0F",
                // Modificador pendurado em base que não é
                // Emoji_Modifier_Base não é sequência emoji.
                "\u2764\uFE0F\uD83C\uDFFD",
                "\u00A9\uD83C\uDFFD",
                "\u200D\uD83D\uDD25",
                "\uD83D\uDD25\u200D");
    }

    @ParameterizedTest
    @MethodSource("invalidos")
    void rejeita(String entrada) {
        assertThatThrownBy(() -> ReactionEmoji.parse(entrada)).isInstanceOf(InvalidReactionEmojiException.class);
        assertThat(ReactionEmoji.tryParse(entrada)).isEmpty();
    }

    @Test
    void rejeitaNuloEAcimaDoTetoDeBytes() {
        assertThatThrownBy(() -> ReactionEmoji.parse(null)).isInstanceOf(InvalidReactionEmojiException.class);
        assertThat(ReactionEmoji.tryParse(null)).isEmpty();
        // Sequencia ZWJ valida grafema a grafema, mas acima dos
        // 32 bytes da coluna depois de canonizar.
        String longa =
                "\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67\u200D\uD83D\uDC66\u200D\uD83D\uDC69\u200D\uD83D\uDC67";
        assertThatThrownBy(() -> ReactionEmoji.parse(longa)).isInstanceOf(InvalidReactionEmojiException.class);
    }

    @Test
    void excecaoCarregaStatusECodigoEstavel() {
        assertThatThrownBy(() -> ReactionEmoji.parse("x"))
                .isInstanceOfSatisfying(InvalidReactionEmojiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(e.getCode()).isEqualTo("REACTION_EMOJI_INVALID");
                });
    }
}
