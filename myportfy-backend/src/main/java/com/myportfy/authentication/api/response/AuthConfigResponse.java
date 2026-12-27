package com.myportfy.authentication.api.response;

/**
 * Configuração pública de autenticação que as telas de entrada
 * consultam na abertura (#905): só o que o front precisa decidir —
 * se o desafio anti-robô está exigido no servidor. A secret em si
 * nunca sai daqui; só o booleano.
 */
public record AuthConfigResponse(boolean captchaRequired) {

    public static AuthConfigResponse from(boolean captchaRequired) {
        return new AuthConfigResponse(captchaRequired);
    }
}
