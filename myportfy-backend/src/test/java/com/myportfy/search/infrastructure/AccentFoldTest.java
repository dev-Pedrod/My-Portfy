package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Dobra de acentos da busca (#1195): termo e coluna passam pela mesma tradução. */
class AccentFoldTest {

    @Test
    void termoSemAcentoFicaComoEstaSoMinusculo() {
        assertThat(AccentFold.foldTerm("Atualizacao")).isEqualTo("atualizacao");
        assertThat(AccentFold.foldTerm("coracao")).isEqualTo("coracao");
    }

    @Test
    void termoComAcentoPerdeOAcento() {
        assertThat(AccentFold.foldTerm("Atualização")).isEqualTo("atualizacao");
        assertThat(AccentFold.foldTerm("CORAÇÃO")).isEqualTo("coracao");
        assertThat(AccentFold.foldTerm("José Ñandú")).isEqualTo("jose nandu");
    }

    @Test
    void expressoesDaColunaUsamOsMesmosLiteraisDoTermo() {
        assertThat(AccentFold.ACCENTED_CHARS).hasSize(AccentFold.BASE_CHARS.length());
        assertThat(AccentFold.jpql("post.title")).isEqualTo("accent_fold(post.title)");
        assertThat(AccentFold.sql("u.username"))
                .contains("lower(u.username)")
                .contains("'" + AccentFold.ACCENTED_CHARS + "'")
                .contains("'" + AccentFold.BASE_CHARS + "'");
    }
}
