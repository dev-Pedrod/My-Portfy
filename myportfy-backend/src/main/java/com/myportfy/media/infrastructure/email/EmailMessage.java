package com.myportfy.media.infrastructure.email;

import java.util.Map;

/**
 * Mensagem pronta para entrega por qualquer {@link EmailProvider}.
 *
 * @param replyTo remetente original (e-mails privados entre usuários),
 *                ou {@code null} nos e-mails do sistema. Provedores de
 *                API só aceitam remetente verificado/configurado, então
 *                o autor original vai como reply-to; no SMTP ele vira
 *                o próprio From.
 * @param templateId id de template editável no provedor (hoje só o
 *                Brevo usa), ou {@code null}/0 para enviar o HTML do
 *                código. Quando o provedor rejeita o template, o HTML
 *                de {@code html} é o fallback de envio.
 * @param params variáveis do template do provedor (sem segredos);
 *                vazio quando não há template.
 */
public record EmailMessage(String replyTo, String to, String subject, String html,
                           Long templateId, Map<String, Object> params) {

    public EmailMessage(String replyTo, String to, String subject, String html) {
        this(replyTo, to, subject, html, null, Map.of());
    }

    public boolean hasTemplate() {
        return templateId != null && templateId > 0;
    }
}
