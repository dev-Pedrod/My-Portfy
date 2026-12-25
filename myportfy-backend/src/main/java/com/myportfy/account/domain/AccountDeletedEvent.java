package com.myportfy.account.domain;

import lombok.Getter;

/**
 * Fato de domínio: uma conta acabou de ser excluída (desativada). Quem
 * reage (hoje: o e-mail avisando da janela de 30 dias para voltar,
 * #763) é um listener — a exclusão não conhece e-mail.
 */
@Getter
public class AccountDeletedEvent {

    private final String email;
    private final String username;

    public AccountDeletedEvent(String email, String username) {
        this.email = email;
        this.username = username;
    }
}
