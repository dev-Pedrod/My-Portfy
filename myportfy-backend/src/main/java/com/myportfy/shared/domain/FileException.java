package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

public class FileException extends DomainException {

    public static final String IMAGE_STORAGE_NOT_CONFIGURED = "IMAGE_STORAGE_NOT_CONFIGURED";

    public FileException(String msg) {
        this(msg, null);
    }

    public FileException(String msg, String code) {
        super(HttpStatus.BAD_REQUEST, code, msg);
    }

    public FileException(String msg, String code, HttpStatus status) {
        super(status, code, msg);
    }
}
