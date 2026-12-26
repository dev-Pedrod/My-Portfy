package com.myportfy.authentication.application;

/**
 * Motivo de uma recusa de refresh (#859), registrado em log estruturado
 * para a proxima sessao caida ser diagnosticavel num olhar. Enum fechado
 * e contavel: nunca carrega valor de token, hash ou dado do usuario, e
 * nunca aparece na resposta — o cliente continua recebendo o 401
 * generico SESSION_EXPIRED.
 */
public enum RefreshRefusalReason {
    /** A requisicao chegou sem o cookie de refresh. */
    COOKIE_MISSING,
    /** O hash do token apresentado nao existe no banco. */
    TOKEN_UNKNOWN,
    /** O token ja foi revogado (logout, troca de senha ou marcacao de expiracao). */
    TOKEN_REVOKED,
    /** A conta dona do token esta desativada. */
    ACCOUNT_DISABLED,
    /** Token ja substituido reusado fora da janela de tolerancia: a familia e revogada. */
    TOKEN_REUSED,
    /** O token passou do proprio prazo de validade. */
    TOKEN_EXPIRED,
    /** A familia passou do teto absoluto (3x o TTL do refresh, contados do login). */
    FAMILY_EXPIRED
}
