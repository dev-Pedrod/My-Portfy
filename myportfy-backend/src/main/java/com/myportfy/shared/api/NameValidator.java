package com.myportfy.shared.api;

import java.util.regex.Pattern;

/**
 * Validação de username e nome completo do cadastro.
 *
 * <p>Os padrões são pré-compilados e lineares: o separador é
 * obrigatório dentro do grupo repetido. Com separador opcional
 * ({@code ([._-]?[a-zA-Z0-9]+)*}) uma entrada longa inválida gera
 * backtracking exponencial (ReDoS) no endpoint público de cadastro.
 * Comprimento é checado antes da regex pelo mesmo motivo: o
 * {@code @Length} do DTO roda no mesmo passe de validação, sem
 * curto-circuito.
 */
public final class NameValidator {

    private static final Pattern USERNAME =
            Pattern.compile("^[a-zA-Z0-9]+(?:[._-][a-zA-Z0-9]+)*$");
    private static final Pattern NAME =
            Pattern.compile("^[a-zA-ZÀ-ú]+(?:[ '][a-zA-ZÀ-ú]+)*$");

    private NameValidator() {
    }

    public static boolean validateUsername(String userName) {
        return userName != null
                && userName.length() >= 2
                && userName.length() <= 16
                && USERNAME.matcher(userName).matches();
    }

    public static boolean validateName(String name) {
        return name != null
                && name.length() >= 2
                && name.length() <= 55
                && NAME.matcher(name).matches();
    }
}
