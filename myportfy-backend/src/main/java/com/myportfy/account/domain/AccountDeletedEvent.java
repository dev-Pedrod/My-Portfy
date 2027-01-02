package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: uma conta acabou de ser excluída (desativada). Quem
 * reage (hoje: o e-mail avisando da janela de 30 dias para voltar,
 * #763; e a reversão do engajamento da conta nos posts de outros,
 * #833) é um listener — a exclusão não conhece e-mail nem contadores.
 */
@Getter
public class AccountDeletedEvent {

    private final Long userId;
    private final String email;
    private final String username;

    public AccountDeletedEvent(Long userId, String email, String username) {
        this.userId = userId;
        this.email = email;
        this.username = username;
    }
}
