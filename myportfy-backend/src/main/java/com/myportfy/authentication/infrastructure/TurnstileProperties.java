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
        @DefaultValue("https://challenges.cloudflare.com/turnstile/v0/siteverify") String siteverifyUrl,
        @DefaultValue("false") boolean testWidget) {

    /** URL real do siteverify: fora dela, o ambiente fala com um dublê. */
    public static final String REAL_SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    public boolean isConfigured() {
        return secretKey != null && !secretKey.isBlank();
    }

    /**
     * Modo de teste do widget (#1231): o front não carrega o script
     * da Cloudflare e emite um token local, que o siteverify dublê
     * aprova. Só vale com as duas condições juntas: a propriedade
     * ligada E o siteverify fora da URL real. Variável ligada por
     * engano num ambiente de verdade (URL real) nunca ativa o modo.
     */
    public boolean isTestWidgetActive() {
        return testWidget && !REAL_SITEVERIFY_URL.equals(siteverifyUrl);
    }
}
