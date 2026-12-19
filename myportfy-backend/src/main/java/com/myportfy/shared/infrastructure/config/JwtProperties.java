package com.myportfy.shared.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** JWT (env JWT_SECRET/JWT_EXPIRATION via application.properties). */
@ConfigurationProperties("jwt")
public record JwtProperties(String secret, long expiration) {
}
