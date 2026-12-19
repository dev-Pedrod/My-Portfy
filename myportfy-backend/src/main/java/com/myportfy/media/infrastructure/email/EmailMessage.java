package com.myportfy.media.infrastructure.email;

/**
 * Mensagem pronta para entrega por qualquer {@link EmailProvider}.
 *
 * @param replyTo remetente original (e-mails privados entre usuários),
 *                ou {@code null} nos e-mails do sistema. Provedores de
 *                API só aceitam remetente verificado/configurado, então
 *                o autor original vai como reply-to; no SMTP ele vira
 *                o próprio From.
 */
public record EmailMessage(String replyTo, String to, String subject, String html) {
}
