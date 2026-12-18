package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class ConfirmationTokenException extends DomainException {

    public ConfirmationTokenException(String msg) {
        super(HttpStatus.BAD_REQUEST, "CONFIRMATION_TOKEN_INVALID", msg);
    }
}
