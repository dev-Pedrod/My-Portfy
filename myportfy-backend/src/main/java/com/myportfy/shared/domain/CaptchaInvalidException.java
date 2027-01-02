package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * O token do desafio anti-robô foi apresentado, mas a verificação
 * no servidor o recusou — inválido, expirado, já usado ou falha na
 * verificação (#880). Mapeada para 403 com
 * {@code code = CAPTCHA_INVALID}: o front reseta o widget e pede
 * um token novo, sem tratar como erro de credencial.
 */
public class CaptchaInvalidException extends DomainException {

    public static final String CODE = "CAPTCHA_INVALID";
    public static final String MESSAGE = "A confirmação anti-robô falhou. Tente novamente.";

    public CaptchaInvalidException() {
        super(HttpStatus.FORBIDDEN, CODE, MESSAGE);
    }
}
