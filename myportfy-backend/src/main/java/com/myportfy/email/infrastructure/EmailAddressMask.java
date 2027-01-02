package com.myportfy.email.infrastructure;

/**
 * Máscara de e-mail para logs (#1118): os logs da aplicação são
 * exportados ao Grafana Cloud via OTLP, então o caminho de envio
 * nunca registra o endereço completo do destinatário. Mantém o
 * começo da parte local e o domínio, no mesmo formato da máscara
 * de exibição da troca de e-mail (ex.: ma***@gmail.com). Entrada
 * nula, vazia ou sem '@' vira "***": log nunca ecoa o valor cru.
 */
public final class EmailAddressMask {

    private EmailAddressMask() {}

    public static String mask(String email) {
        if (email == null) {
            return "***";
        }
        int at = email.indexOf('@');
        if (at < 1) {
            return "***";
        }
        String local = email.substring(0, at);
        String visible = local.length() > 2 ? local.substring(0, 2) : local.substring(0, 1);
        return visible + "***" + email.substring(at);
    }
}
