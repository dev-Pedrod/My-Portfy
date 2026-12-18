package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class ObjectNotFoundException extends DomainException {

    public ObjectNotFoundException(String msg) {
        super(HttpStatus.NOT_FOUND, "NOT_FOUND", msg);
    }
}
