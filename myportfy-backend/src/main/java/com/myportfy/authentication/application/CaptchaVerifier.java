package com.myportfy.authentication.application;

/**
 * Porta do desafio anti-robô (#880): quem decide se um token de
 * desafio é válido é o servidor, chamando o provedor (adaptador em
 * {@code infrastructure}). Sem provedor configurado no ambiente,
 * {@link #isEnabled()} é falso e o desafio fica desligado — é assim
 * que o ambiente local sobe sem chaves; ambiente real (dev
 * hospedado e produção) sempre tem a chave configurada.
 */
public interface CaptchaVerifier {

    /** Desafio ligado neste ambiente (secret do provedor presente). */
    boolean isEnabled();

    /**
     * Widget de teste ativo neste ambiente (#1231): o front emite o
     * token localmente, sem o script do provedor, e a verificação
     * segue no siteverify configurado (o dublê local do ambiente de
     * testes). Padrão falso: só o adaptador real responde, a partir
     * da configuração dele.
     */
    default boolean isTestWidgetActive() {
        return false;
    }

    /**
     * Verifica o token junto ao provedor. Token é de uso único e
     * vida curta; qualquer falha do provedor ou da rede conta como
     * inválido (falha fechado) — quem chama não distingue o motivo.
     */
    boolean verify(String token, String remoteIp);
}
