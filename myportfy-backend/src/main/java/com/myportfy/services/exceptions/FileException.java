package com.myportfy.services.exceptions;

import lombok.Getter;

@Getter
public class FileException extends RuntimeException {

    public static final String IMAGE_STORAGE_NOT_CONFIGURED = "IMAGE_STORAGE_NOT_CONFIGURED";

    private final String code;

    public FileException(String msg) {
        this(msg, null);
    }

    public FileException(String msg, String code) {
        super(msg);
        this.code = code;
    }
}
