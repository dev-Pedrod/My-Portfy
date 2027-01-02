package com.myportfy.notification.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Digest de e-mail das notificações (#862): liga/desliga e atraso
 * configuráveis por ambiente ({@code NOTIFICATIONS_EMAIL_ENABLED} e
 * {@code NOTIFICATIONS_EMAIL_DELAY}). O liga/desliga é checado no job:
 * desligado, nada é enviado nem marcado, e o pendente vencido volta a
 * ser elegível ao religar. E-mails essenciais (confirmação de conta,
 * recuperação de senha) não passam pelo digest e ignoram este toggle.
 */
@ConfigurationProperties("notifications.email")
public record NotificationEmailProperties(@DefaultValue("true") boolean enabled, @DefaultValue("1h") Duration delay) {

    @ConstructorBinding
    public NotificationEmailProperties {}
}
