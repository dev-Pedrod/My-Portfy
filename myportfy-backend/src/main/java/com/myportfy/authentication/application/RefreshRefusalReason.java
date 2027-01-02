package com.myportfy.authentication.application;

/**
 * Motivo de uma recusa de refresh (#859), registrado em log estruturado
 * para a proxima sessao caida ser diagnosticavel num olhar. Enum fechado
 * e contavel: nunca carrega valor de token, hash ou dado do usuario, e
 * nunca aparece na resposta — o cliente continua recebendo o 401
 * generico SESSION_EXPIRED.
 *
 * <p>O motivo tambem decide se a resposta limpa os cookies da sessao
 * (#910): a limpeza so acompanha a recusa <b>definitiva para a
 * familia</b>. Nas demais, o cookie que o navegador guarda pode ser
 * mais novo que o da requisicao recusada (outra superficie rotacionou
 * ou logou de novo), e apaga-lo derrubaria uma sessao viva — era isso
 * que derrotava a segunda tentativa do cliente (#859).</p>
 */
public enum RefreshRefusalReason {
    /** A requisicao chegou sem o cookie de refresh. */
    COOKIE_MISSING(false),
    /** O hash do token apresentado nao existe no banco. */
    TOKEN_UNKNOWN(false),
    /** O token ja foi revogado (logout, troca de senha ou marcacao de expiracao). */
    TOKEN_REVOKED(false),
    /** A conta dona do token esta desativada. */
    ACCOUNT_DISABLED(true),
    /** Token ja substituido reusado fora da janela de tolerancia: a familia e revogada. */
    TOKEN_REUSED(true),
    /** O token passou do proprio prazo de validade. */
    TOKEN_EXPIRED(false),
    /** A familia passou do teto absoluto (3x o TTL do refresh, contados do login). */
    FAMILY_EXPIRED(true);

    private final boolean definitiveForFamily;

    RefreshRefusalReason(boolean definitiveForFamily) {
        this.definitiveForFamily = definitiveForFamily;
    }

    /**
     * A recusa encerra a familia do token apresentado sem resgate:
     * nenhum cookie mais novo da mesma familia pode renovar a sessao
     * (familia revogada ou alem do teto, conta desativada). So nesses
     * casos a resposta do refresh limpa os cookies; nas recusas
     * resgataveis, expiracao e revogacao sao por token e um irmao
     * mais novo da familia pode estar valido.
     */
    public boolean isDefinitiveForFamily() {
        return definitiveForFamily;
    }
}
