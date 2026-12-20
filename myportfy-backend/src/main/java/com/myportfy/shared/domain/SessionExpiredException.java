package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/** Sessao expirada/revogada: front mostra a mensagem e volta ao login. */
public class SessionExpiredException extends DomainException {
    public SessionExpiredException() {
        super(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED",
                "Sua sessão expirou. Faça login novamente.");
    }
}
