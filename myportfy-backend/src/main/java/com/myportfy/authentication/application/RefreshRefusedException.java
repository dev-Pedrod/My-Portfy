package com.myportfy.authentication.application;

import com.myportfy.shared.domain.SessionExpiredException;

/**
 * Recusa de rotacao do refresh carregando o motivo (#859) ate a camada
 * HTTP: a resposta ao cliente continua o 401 generico
 * SESSION_EXPIRED da superclasse — o motivo nunca vai no corpo; ele so
 * decide se a resposta limpa os cookies da sessao (#910).
 */
public class RefreshRefusedException extends SessionExpiredException {

    private final RefreshRefusalReason reason;

    public RefreshRefusedException(RefreshRefusalReason reason) {
        super();
        this.reason = reason;
    }

    public RefreshRefusalReason reason() {
        return reason;
    }
}
