package com.myportfy.identity.domain;

/** Finalidade de um token de confirmação: token de um fluxo não vale em outro. */
public enum TokenPurpose {
    ACCOUNT_CONFIRMATION,
    PASSWORD_UPDATE,
    PASSWORD_RESET,
    ACCOUNT_REACTIVATION
}
