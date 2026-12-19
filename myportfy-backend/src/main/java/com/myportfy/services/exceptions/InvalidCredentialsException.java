package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

/**
 * Credencial informada não confere (ex.: senha atual errada ao trocar a
 * senha). Mapeada para 401 com {@code code} no corpo de erro padronizado,
 * para o front distinguir de sessão expirada e de erro de validação (422).
 */
public class InvalidCredentialsException extends DomainException {

    public InvalidCredentialsException(String code, String msg) {
        super(HttpStatus.UNAUTHORIZED, code, msg);
    }
}
