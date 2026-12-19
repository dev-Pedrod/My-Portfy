package com.myportfy.services.exceptions;

import org.springframework.http.HttpStatus;

/**
 * Ação bloqueada porque o e-mail do usuário ainda não foi confirmado.
 * Diferente de sessão inválida: o front deve manter o usuário logado e
 * exibir o aviso (e a opção de reenviar a confirmação), sem forçar logout.
 * Mapeada para 403 com {@code code = EMAIL_NOT_CONFIRMED} no corpo de erro.
 */
public class EmailNotConfirmedException extends DomainException {

    public static final String CODE = "EMAIL_NOT_CONFIRMED";

    public EmailNotConfirmedException(String msg) {
        super(HttpStatus.FORBIDDEN, CODE, msg);
    }
}
