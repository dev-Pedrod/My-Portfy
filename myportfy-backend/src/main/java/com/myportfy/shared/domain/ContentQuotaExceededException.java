package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

public class ContentQuotaExceededException extends DomainException {
    public ContentQuotaExceededException(String m) {
        super(HttpStatus.TOO_MANY_REQUESTS, "CONTENT_QUOTA_EXCEEDED", m, 60);
    }
}
