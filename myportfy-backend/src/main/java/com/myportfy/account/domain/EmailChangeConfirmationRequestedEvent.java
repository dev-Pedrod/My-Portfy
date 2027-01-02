package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: a troca de e-mail pendente (#1057) precisa do
 * e-mail de confirmação no endereço novo — no pedido da conta
 * não confirmada ou depois da liberação do Modelo B. Quem reage
 * é o listener de e-mail, síncrono como o da liberação.
 */
@Getter
public class EmailChangeConfirmationRequestedEvent {

    private final User user;

    public EmailChangeConfirmationRequestedEvent(User user) {
        this.user = user;
    }
}
