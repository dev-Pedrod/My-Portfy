package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class EmailException extends DomainException {

    public EmailException(String msg) {
        super(HttpStatus.INTERNAL_SERVER_ERROR, "EMAIL_SEND_FAILED", msg);
    }
}
