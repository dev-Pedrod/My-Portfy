package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

public class AuthorizationException extends DomainException {

    public AuthorizationException(String msg) {
        super(HttpStatus.FORBIDDEN, "FORBIDDEN", msg);
    }
}
