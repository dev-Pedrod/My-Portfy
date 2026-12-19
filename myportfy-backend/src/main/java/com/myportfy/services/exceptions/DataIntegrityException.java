package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

public class DataIntegrityException extends DomainException {

    public DataIntegrityException(String msg) {
        super(HttpStatus.CONFLICT, "DATA_INTEGRITY", msg);
    }
}
