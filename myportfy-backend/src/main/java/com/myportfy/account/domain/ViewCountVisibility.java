package com.myportfy.account.domain;

/**
 * Quem vê o contador de visualizações dos posts do autor (#621):
 * todos (PUBLIC, o padrão) ou só o próprio autor (ONLY_AUTHOR).
 * Preferência da conta, ajustada nas configurações do perfil.
 */
public enum ViewCountVisibility {
    PUBLIC,
    ONLY_AUTHOR
}
