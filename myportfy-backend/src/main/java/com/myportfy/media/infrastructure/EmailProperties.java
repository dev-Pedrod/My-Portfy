package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Remetente e orçamento diário compartilhados dos provedores. */
@ConfigurationProperties("email")
public record EmailProperties(@DefaultValue("onboarding@resend.dev") String from,
                              @DefaultValue("300") int dailyLimit) {
    public EmailProperties(String from) {
        this(from, 300);
    }
}
