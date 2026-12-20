package com.myportfy.identity.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * JWT (env JWT_SECRET/JWT_EXPIRATION via application.properties).
 * Access token curto (padrao 15 min); refresh token rotativo de 30 dias
 * (JWT_REFRESH_EXPIRATION) renova a sessao sem novo login.
 */
@ConfigurationProperties("jwt")
public record JwtProperties(String secret, long expiration,
                            @DefaultValue("2592000000") long refreshExpiration) {
}
