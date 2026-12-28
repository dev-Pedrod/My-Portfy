package com.myportfy.platform.api.validation;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * A régua é a constraint {@code @Email} do cadastro executada
 * programaticamente (#997): o que o cadastro aceita, a edição de
 * perfil aceita; o que ele recusa, ela recusa.
 */
class EmailValidatorTest {

    @Test
    void emailValidoEAceito() {
        assertTrue(EmailValidator.validateEmail("maria@example.com"));
        assertTrue(EmailValidator.validateEmail("maria.silva+tag@empresa.com.br"));
    }

    @Test
    void emailInvalidoERecusado() {
        assertFalse(EmailValidator.validateEmail(null));
        assertFalse(EmailValidator.validateEmail(""));
        assertFalse(EmailValidator.validateEmail("email-invalido"));
        assertFalse(EmailValidator.validateEmail("maria@"));
        assertFalse(EmailValidator.validateEmail("@example.com"));
        assertFalse(EmailValidator.validateEmail("maria @example.com"));
    }
}
