package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * Fluxo sensível (cadastro, recuperação de senha, login após o
 * limiar de falhas) exigiu o desafio anti-robô e nenhum token foi
 * apresentado (#880). Mapeada para 403 com
 * {@code code = CAPTCHA_REQUIRED}: o front exibe o widget e repete
 * a tentativa com o token.
 */
public class CaptchaRequiredException extends DomainException {

    public static final String CODE = "CAPTCHA_REQUIRED";
    public static final String MESSAGE = "Confirme que você não é um robô para continuar.";

    public CaptchaRequiredException() {
        super(HttpStatus.FORBIDDEN, CODE, MESSAGE);
    }
}
