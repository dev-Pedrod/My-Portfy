package com.myportfy.account.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/**
 * Escolha de avatar (#1166): o documento é validado contra as listas
 * fechadas da biblioteca Personas e persistido só na forma canônica
 * (chaves em ordem fixa, cores em maiúsculas, sem campo extra).
 */
class AvatarChoiceTest {

    @Test
    void personaValidaViraCanonico() {
        assertThat(AvatarChoice.canonicalize("{\"kind\":\"PERSONA\",\"id\":\"f3\"}"))
                .isEqualTo("{\"kind\":\"PERSONA\",\"id\":\"f3\"}");
        assertThat(AvatarChoice.canonicalize("{\"kind\":\"PERSONA\",\"id\":\"N8\"}"))
                .isEqualTo("{\"kind\":\"PERSONA\",\"id\":\"n8\"}");
    }

    @Test
    void customValidoNormalizaCoresEOrdem() {
        String raw = "{\"bodyColor\":\"f55d81\",\"kind\":\"CUSTOM\",\"mouth\":\"Smile\","
                + "\"skinColor\":\"e4a070\",\"hair\":\"Bald\",\"hairColor\":\"362c47\","
                + "\"eyes\":\"Open\",\"facialHair\":\"None\",\"body\":\"Round\"}";
        assertThat(AvatarChoice.canonicalize(raw))
                .isEqualTo("{\"kind\":\"CUSTOM\",\"skinColor\":\"E4A070\",\"hair\":\"Bald\","
                        + "\"hairColor\":\"362C47\",\"eyes\":\"Open\",\"mouth\":\"Smile\","
                        + "\"facialHair\":\"None\",\"body\":\"Round\",\"bodyColor\":\"F55D81\"}");
    }

    @Test
    void vazioOuNuloEhSemEscolha() {
        assertThat(AvatarChoice.canonicalize(null)).isNull();
        assertThat(AvatarChoice.canonicalize("")).isNull();
        assertThat(AvatarChoice.canonicalize("   ")).isNull();
        assertThat(AvatarChoice.isValid(null)).isTrue();
        assertThat(AvatarChoice.isValid("")).isTrue();
    }

    @Test
    void rejeitaForaDasListas() {
        assertThat(AvatarChoice.isValid("{\"kind\":\"PERSONA\",\"id\":\"f9\"}")).isFalse();
        assertThat(AvatarChoice.isValid("{\"kind\":\"PERSONA\",\"id\":\"x1\"}")).isFalse();
        assertThat(AvatarChoice.isValid("{\"kind\":\"OUTRO\",\"id\":\"f1\"}")).isFalse();
        assertThat(AvatarChoice.isValid("{\"kind\":\"CUSTOM\",\"skinColor\":\"000000\",\"hair\":\"Bald\","
                        + "\"hairColor\":\"362C47\",\"eyes\":\"Open\",\"mouth\":\"Smile\","
                        + "\"facialHair\":\"None\",\"body\":\"Round\",\"bodyColor\":\"54D7C7\"}"))
                .isFalse();
        assertThat(AvatarChoice.isValid("{\"kind\":\"CUSTOM\",\"skinColor\":\"E4A070\",\"hair\":\"RaboDeCavalo\","
                        + "\"hairColor\":\"362C47\",\"eyes\":\"Open\",\"mouth\":\"Smile\","
                        + "\"facialHair\":\"None\",\"body\":\"Round\",\"bodyColor\":\"54D7C7\"}"))
                .isFalse();
    }

    @Test
    void rejeitaJsonQuebradoEAusenciaDeCampo() {
        assertThatThrownBy(() -> AvatarChoice.canonicalize("{nao-e-json")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> AvatarChoice.canonicalize("{\"kind\":\"PERSONA\"}"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> AvatarChoice.canonicalize("[]")).isInstanceOf(IllegalArgumentException.class);
    }
}
