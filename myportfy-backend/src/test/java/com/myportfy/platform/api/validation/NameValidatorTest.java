package com.myportfy.platform.api.validation;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

class NameValidatorTest {

    @Test
    void usernameValidoContinuaAceito() {
        assertTrue(NameValidator.validateUsername("joao"));
        assertTrue(NameValidator.validateUsername("joao.pedro-1_2"));
        assertTrue(NameValidator.validateUsername("a1b"));
    }

    /** Fronteira do mínimo de 3 caracteres (#944): 2 recusa, 3 aceita. */
    @Test
    void usernameComDoisCaracteresERecusado() {
        assertFalse(NameValidator.validateUsername("a1"));
        assertFalse(NameValidator.validateUsername("ab"));
        assertTrue(NameValidator.validateUsername("a1b"));
        assertTrue(NameValidator.validateUsername("abc"));
    }

    @Test
    void usernameInvalidoContinuaRecusado() {
        assertFalse(NameValidator.validateUsername(null));
        assertFalse(NameValidator.validateUsername(""));
        assertFalse(NameValidator.validateUsername("a"));
        assertFalse(NameValidator.validateUsername("a".repeat(17)));
        assertFalse(NameValidator.validateUsername(".joao"));
        assertFalse(NameValidator.validateUsername("joao."));
        assertFalse(NameValidator.validateUsername("joao..pedro"));
        assertFalse(NameValidator.validateUsername("qa test!"));
    }

    @Test
    void nomeValidoEInvalido() {
        assertTrue(NameValidator.validateName("João Pedro"));
        assertTrue(NameValidator.validateName("Maria D'Ávila"));
        assertFalse(NameValidator.validateName(null));
        assertFalse(NameValidator.validateName(""));
        assertFalse(NameValidator.validateName("João123"));
        assertFalse(NameValidator.validateName("João  Pedro"));
        assertFalse(NameValidator.validateName("a".repeat(56)));
    }

    /**
     * Regressão ReDoS (#245): com o separador opcional no grupo
     * repetido, estas entradas levavam tempo exponencial. O teto de
     * 1s só passa com regex linear e checagem de tamanho antes.
     */
    @Test
    @Timeout(1)
    void entradasLongasInvalidasNaoTravam() {
        assertFalse(NameValidator.validateUsername("a".repeat(10_000) + "!"));
        assertFalse(NameValidator.validateUsername("a.".repeat(5_000) + "!"));
        assertFalse(NameValidator.validateName("a".repeat(10_000) + "1"));
        assertFalse(NameValidator.validateName("a ".repeat(5_000) + "1"));
    }
}
