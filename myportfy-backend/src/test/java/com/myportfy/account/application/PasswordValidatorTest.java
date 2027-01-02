package com.myportfy.account.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Regras de complexidade da senha (#587): maiúscula, minúscula, número e caractere especial. */
class PasswordValidatorTest {

    @Test
    void aceitaSenhaComTodosOsRequisitos() {
        assertThat(PasswordValidator.validatePassword("Senha@123")).isTrue();
        assertThat(PasswordValidator.validatePassword("Outra#Senha9")).isTrue();
    }

    @Test
    void rejeitaSenhaSemCaractereEspecial() {
        assertThat(PasswordValidator.validatePassword("Senha123")).isFalse();
    }

    @Test
    void rejeitaSenhaSemMaiusculaMinusculaOuNumero() {
        assertThat(PasswordValidator.validatePassword("senha@123")).isFalse();
        assertThat(PasswordValidator.validatePassword("SENHA@123")).isFalse();
        assertThat(PasswordValidator.validatePassword("Senha@abc")).isFalse();
    }

    @Test
    void rejeitaEspacoECumprimentoForaDaFaixa() {
        assertThat(PasswordValidator.validatePassword("Senha @123")).isFalse();
        assertThat(PasswordValidator.validatePassword("Se@1")).isFalse();
        assertThat(PasswordValidator.validatePassword("Senha@123Senha@123Senha@123Senha@1"))
                .isFalse();
    }

    @Test
    void letraAcentuadaNaoContaComoCaractereEspecial() {
        // "á" é letra (\p{L}): não satisfaz o requisito de especial.
        assertThat(PasswordValidator.validatePassword("Senhá1234")).isFalse();
    }
}
