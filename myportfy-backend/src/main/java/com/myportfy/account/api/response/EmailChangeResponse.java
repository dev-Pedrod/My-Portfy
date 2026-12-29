package com.myportfy.account.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.EmailChangeStep;

/**
 * Estado mínimo da troca de e-mail pendente (#1057): é só o que a
 * seção de e-mail das Configurações exibe — para qual e-mail a
 * troca vai, em que etapa ela está e para onde (mascarado) o link
 * da etapa atual foi enviado. Resposta do pedido de troca e,
 * pelos campos {@code pendingEmail}/{@code step}, o estado que o
 * {@code GET /users/me} expõe enquanto a troca está pendente.
 */
@JsonInclude(NON_NULL)
public record EmailChangeResponse(String pendingEmail, EmailChangeStep step, String destinationEmail) {

    /** Máscara de exibição: começo da parte local + domínio (ex.: ma***@gmail.com). */
    public static String mask(String email) {
        int at = email.indexOf('@');
        if (at < 1) {
            return email;
        }
        String local = email.substring(0, at);
        String visible = local.length() > 2 ? local.substring(0, 2) : local.substring(0, 1);
        return visible + "***" + email.substring(at);
    }
}
