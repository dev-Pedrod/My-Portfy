package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: a troca de e-mail pendente (#1057) precisa do
 * e-mail de liberação no endereço atual (Modelo B). Quem reage é
 * o listener de e-mail — o caso de uso da troca não conhece o
 * envio. O listener é síncrono: se o envio falhar, o pedido
 * inteiro desfaz (nenhuma troca pendente sem o e-mail da etapa).
 */
@Getter
public class EmailChangeReleaseRequestedEvent {

    private final User user;

    public EmailChangeReleaseRequestedEvent(User user) {
        this.user = user;
    }
}
