package com.myportfy.platform.api.validation;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.constraints.Email;

/**
 * Validação de formato de e-mail fora do passe de constraints do
 * DTO, para o caso de uso que só valida o valor ALTERADO (edição
 * de perfil, #997). A régua é a mesma do cadastro — a constraint
 * {@code @Email} do Bean Validation: esta classe só a executa
 * programaticamente sobre o valor candidato. Nenhuma segunda
 * régua (regex própria) nasce aqui. Nulo e vazio são recusados
 * como no cadastro, onde o DTO pareia o {@code @Email} com
 * {@code @NotBlank} (a constraint, sozinha, aceita vazio).
 */
public final class EmailValidator {

    private static final Validator VALIDATOR =
            Validation.buildDefaultValidatorFactory().getValidator();

    private record Candidate(@Email String email) {}

    private EmailValidator() {}

    public static boolean validateEmail(String email) {
        return email != null
                && !email.isEmpty()
                && VALIDATOR.validate(new Candidate(email)).isEmpty();
    }
}
