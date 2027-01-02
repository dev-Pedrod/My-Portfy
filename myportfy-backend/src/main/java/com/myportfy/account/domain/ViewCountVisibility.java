package com.myportfy.account.domain;

/**
 * Quem vê o contador de visualizações de um post: todos (PUBLIC)
 * ou só o próprio autor (ONLY_AUTHOR). É a preferência da conta
 * (#621, ajustada nas configurações do perfil) e, desde a #852,
 * também o override por post — onde o padrão da conta passou a
 * ser ONLY_AUTHOR.
 */
public enum ViewCountVisibility {
    PUBLIC,
    ONLY_AUTHOR
}
