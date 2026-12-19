package com.myportfy.identity.domain;
import com.myportfy.identity.application.UserService;

import com.myportfy.identity.domain.User;
import lombok.Getter;

/**
 * Fato de domínio: um usuário acabou de se cadastrar (já persistido).
 * Quem reage (hoje: envio do e-mail de confirmação) é um listener —
 * o cadastro não conhece e-mail, e novos efeitos (métricas, boas-vindas)
 * entram como listeners novos sem tocar no UserService.
 *
 * <p>O listener roda de forma síncrona e registra o resultado em
 * {@link #confirmationEmailSent}, porque a resposta do cadastro precisa
 * dizer honestamente se o e-mail saiu ({@code emailConfirmationSent}).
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
