package com.myportfy.shared.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Cookie httpOnly de autenticação (COOKIE_SECURE/COOKIE_SAMESITE). */
@ConfigurationProperties("cookie")
public record CookieProperties(@DefaultValue("false") boolean secure,
                               @DefaultValue("Lax") String samesite) {
}
