package com.myportfy.authentication.application;

import com.myportfy.shared.domain.DomainException;
import org.springframework.http.HttpStatus;

/**
 * Falha esperada do fluxo de login social. O {@code reason} é o
 * token estável que o front traduz em mensagem (query
 * {@code external} da tela de login/configurações); nunca carrega
 * detalhe interno, token ou dado do provedor.
 */
public class ExternalLoginException extends DomainException {

    private final String reason;

    public ExternalLoginException(String reason, String message) {
        super(HttpStatus.BAD_REQUEST, "EXTERNAL_LOGIN_FAILED", message);
        this.reason = reason;
    }

    public String reason() {
        return reason;
    }
}
