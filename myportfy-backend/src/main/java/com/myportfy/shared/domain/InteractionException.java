package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

public class InteractionException extends DomainException {
    public InteractionException(HttpStatus s, String code, String msg) {
        super(s, code, msg);
    }

    public static InteractionException notFound(String code, String msg) {
        return new InteractionException(HttpStatus.NOT_FOUND, code, msg);
    }

    public static InteractionException forbidden(String code, String msg) {
        return new InteractionException(HttpStatus.FORBIDDEN, code, msg);
    }

    public static InteractionException unprocessable(String code, String msg) {
        return new InteractionException(HttpStatus.UNPROCESSABLE_ENTITY, code, msg);
    }
}
