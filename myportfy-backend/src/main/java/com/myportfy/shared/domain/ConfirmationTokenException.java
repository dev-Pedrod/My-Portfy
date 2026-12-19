package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

public class ConfirmationTokenException extends DomainException {

    public ConfirmationTokenException(String msg) {
        super(HttpStatus.BAD_REQUEST, "CONFIRMATION_TOKEN_INVALID", msg);
    }
}
