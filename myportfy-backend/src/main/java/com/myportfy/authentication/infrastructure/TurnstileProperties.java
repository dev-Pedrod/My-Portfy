package com.myportfy.authentication.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Cloudflare Turnstile (#880): a secret key vem só de env
 * ({@code TURNSTILE_SECRET_KEY}); vazia, o desafio fica desligado
 * (provedor ausente). A URL do siteverify é configurável para os
 * testes apontarem um dublê, nunca para trocar o provedor.
 */
@ConfigurationProperties("turnstile")
public record TurnstileProperties(
        String secretKey,
        @DefaultValue("https://challenges.cloudflare.com/turnstile/v0/siteverify") String siteverifyUrl) {

    public boolean isConfigured() {
        return secretKey != null && !secretKey.isBlank();
    }
}
