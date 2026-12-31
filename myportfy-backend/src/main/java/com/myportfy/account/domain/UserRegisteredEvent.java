package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: um usuário acabou de se cadastrar (já persistido).
 * Quem reage (hoje: envio do e-mail de confirmação) é um listener —
 * o cadastro não conhece e-mail, e novos efeitos (métricas, boas-vindas)
 * entram como listeners novos sem tocar no UserService.
 *
 * <p>O listener registra em {@link #confirmationEmailSent} o que a
 * resposta do cadastro pode afirmar sem esperar o envio (#1188): o
 * envio foi despachado, de forma assíncrona, para um provedor que
 * entrega a qualquer destinatário ({@code emailConfirmationSent}).
 */
@Getter
public class UserRegisteredEvent {

    private final User user;
    private boolean confirmationEmailSent;

    public UserRegisteredEvent(User user) {
        this.user = user;
    }

    public void markConfirmationEmailSent(boolean sent) {
        this.confirmationEmailSent = sent;
    }
}
