package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Remetente compartilhado dos provedores de e-mail (EMAIL_FROM). */
@ConfigurationProperties("email")
public record EmailProperties(@DefaultValue("onboarding@resend.dev") String from) {
}
