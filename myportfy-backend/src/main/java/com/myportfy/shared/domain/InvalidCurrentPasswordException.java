package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * Senha atual informada não confere numa operação autenticada (troca
 * de senha, troca de e-mail). É erro do formulário, não de
 * autenticação: responde 422 com o código estável
 * {@code INVALID_CURRENT_PASSWORD} — nunca 401, porque o cliente HTTP
 * do front trata 401 fora do login como sessão expirada e encerrava
 * a sessão de quem só errou a senha atual (#1072). O 401 fica para a
 * autenticação de verdade (login).
 */
public class InvalidCurrentPasswordException extends DomainException {

    public InvalidCurrentPasswordException() {
        super(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_CURRENT_PASSWORD", "A senha atual está incorreta.");
    }
}
