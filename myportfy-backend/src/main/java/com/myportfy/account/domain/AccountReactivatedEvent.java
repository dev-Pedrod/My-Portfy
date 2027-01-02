package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: uma conta desativada voltou dentro da janela de
 * 30 dias (#763). Só é publicado na transição real (a conta estava
 * desativada); quem reage (hoje: a restauração do engajamento da
 * conta nos posts de outros, #833) é um listener.
 */
@Getter
public class AccountReactivatedEvent {

    private final Long userId;

    public AccountReactivatedEvent(Long userId) {
        this.userId = userId;
    }
}
