package com.myportfy.email.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Remetente e orçamentos dos provedores de e-mail (#861). O orçamento é
 * por provedor: o Brevo tem teto diário; o Resend, teto diário e mensal;
 * o SMTP (último degrau) não tem teto próprio. Os tetos locais devem
 * ficar abaixo ou iguais à cota real de cada plano.
 */
@ConfigurationProperties("email")
public record EmailProperties(
        @DefaultValue("onboarding@resend.dev") String from,
        @DefaultValue("300") int brevoDailyLimit,
        @DefaultValue("100") int resendDailyLimit,
        @DefaultValue("3000") int resendMonthlyLimit) {

    @ConstructorBinding
    public EmailProperties {}

    /** Conveniência: só remetente e teto do Brevo; o Resend usa os padrões. */
    public EmailProperties(String from, int brevoDailyLimit) {
        this(from, brevoDailyLimit, 100, 3000);
    }
}
