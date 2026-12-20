package com.myportfy.identity.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Cookies httpOnly de autenticação (COOKIE_SECURE/COOKIE_SAMESITE).
 * O refresh token usa caminho restrito aos endpoints de auth
 * (COOKIE_REFRESH_PATH): "/auth" direto no back, "/api/auth" atras do
 * proxy do Netlify, para o navegador so envia-lo onde ele e usado.
 */
@ConfigurationProperties("cookie")
public record CookieProperties(@DefaultValue("false") boolean secure,
                               @DefaultValue("Lax") String samesite,
                               @DefaultValue("/auth") String refreshPath) {
}
