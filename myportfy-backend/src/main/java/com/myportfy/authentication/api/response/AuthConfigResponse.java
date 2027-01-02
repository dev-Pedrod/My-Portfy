package com.myportfy.authentication.api.response;

/**
 * Configuração pública de autenticação que as telas de entrada
 * consultam na abertura (#905): só o que o front precisa decidir —
 * se o desafio anti-robô está exigido no servidor e, no ambiente
 * de testes, se o widget é o de teste (#1231), que emite o token
 * localmente sem o script do provedor. A secret em si nunca sai
 * daqui; só os booleanos.
 */
public record AuthConfigResponse(boolean captchaRequired, boolean captchaTestWidget) {

    public static AuthConfigResponse from(boolean captchaRequired, boolean captchaTestWidget) {
        return new AuthConfigResponse(captchaRequired, captchaTestWidget);
    }
}
