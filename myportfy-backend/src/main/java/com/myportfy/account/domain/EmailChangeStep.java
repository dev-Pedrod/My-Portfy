package com.myportfy.account.domain;

/**
 * Etapa atual da troca de e-mail pendente (#1057), como as
 * Configurações a exibem: aguardando a liberação pelo e-mail
 * atual (só conta confirmada, Modelo B) ou a confirmação pelo
 * e-mail novo (etapa final dos dois modelos).
 */
public enum EmailChangeStep {
    AWAITING_RELEASE,
    AWAITING_CONFIRMATION
}
