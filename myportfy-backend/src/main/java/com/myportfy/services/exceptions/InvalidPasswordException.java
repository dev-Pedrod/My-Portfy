package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class InvalidPasswordException extends DomainException {

    public InvalidPasswordException(String msg) {
        super(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_PASSWORD", msg);
    }
}
