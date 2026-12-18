package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class AuthorizationException extends DomainException {

    public AuthorizationException(String msg) {
        super(HttpStatus.FORBIDDEN, "FORBIDDEN", msg);
    }
}
