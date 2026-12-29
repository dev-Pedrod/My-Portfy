package com.myportfy.account.domain;

/** Finalidade de um token de confirmação: token de um fluxo não vale em outro. */
public enum TokenPurpose {
    ACCOUNT_CONFIRMATION,
    // Legado: o fluxo de troca por token foi removido (#496); o valor fica
    // para tokens antigos ainda gravados serem lidos sem erro.
    PASSWORD_UPDATE,
    PASSWORD_RESET,
    // Legado: o fluxo de reativação por e-mail foi removido (#497); o
    // valor fica para tokens antigos ainda gravados serem lidos sem erro.
    ACCOUNT_REACTIVATION,
    // Troca de e-mail (#1057): a liberação pelo e-mail atual
    // (Modelo B) e a confirmação pelo e-mail novo são tokens
    // distintos — um não vale no passo do outro.
    EMAIL_CHANGE_RELEASE,
    EMAIL_CHANGE_CONFIRMATION
}
