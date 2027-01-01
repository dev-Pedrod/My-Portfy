package com.myportfy.email.infrastructure;

import java.util.Map;

/**
 * Mensagem pronta para entrega por qualquer {@link EmailProvider}.
 *
 * @param replyTo remetente original (e-mails privados entre usuários),
 *                ou {@code null} nos e-mails do sistema. Provedores de
 *                API só aceitam remetente verificado/configurado, então
 *                o autor original vai como reply-to; no SMTP ele vira
 *                o próprio From.
 * @param text versão em texto puro do corpo (#1219), enviada junto
 *                do HTML por todos os provedores; {@code null} quando
 *                ainda não foi gerada (a entrega gera a partir do
 *                HTML da casca).
 * @param templateId id de template editável no provedor (hoje só o
 *                Brevo usa), ou {@code null}/0 para enviar o HTML do
 *                código. Quando o provedor rejeita o template, o HTML
 *                de {@code html} é o fallback de envio.
 * @param params variáveis do template do provedor (sem segredos);
 *                vazio quando não há template.
 */
public record EmailMessage(
        String replyTo,
        String to,
        String subject,
        String html,
        String text,
        Long templateId,
        Map<String, Object> params) {

    public EmailMessage(String replyTo, String to, String subject, String html) {
        this(replyTo, to, subject, html, null, null, Map.of());
    }

    public EmailMessage(
            String replyTo, String to, String subject, String html, Long templateId, Map<String, Object> params) {
        this(replyTo, to, subject, html, null, templateId, params);
    }

    public boolean hasTemplate() {
        return templateId != null && templateId > 0;
    }
}
