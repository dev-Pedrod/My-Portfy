package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/** Conflito ou regra violada ao editar o próprio perfil. */
public class ProfileUpdateException extends DomainException {

    public ProfileUpdateException(HttpStatus status, String code, String message) {
        super(status, code, message);
    }
}
