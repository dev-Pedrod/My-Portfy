package com.myportfy.platform.infrastructure.config;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

/**
 * RestClients dos provedores externos, ja com timeout curto.
 * O timeout entra aqui, na construcao do cliente injetado, e nao
 * no provider: sobrescrever a requestFactory no builder recebido
 * apagaria uma factory ja configurada (ex.: o mock dos testes,
 * que passaria a chamar a API real).
 */
@Configuration
public class ProviderRestClientConfig {

    @Bean
    @Qualifier("emailRestClient")
    RestClient emailRestClient(RestClient.Builder builder) {
        return builder.clone()
                .requestFactory(HttpTimeouts.factory(Duration.ofSeconds(3), Duration.ofSeconds(10)))
                .build();
    }

    @Bean
    @Qualifier("uploadRestClient")
    RestClient uploadRestClient(RestClient.Builder builder) {
        return builder.clone()
                .requestFactory(HttpTimeouts.factory(Duration.ofSeconds(3), Duration.ofSeconds(30)))
                .build();
    }

    @Bean
    @Qualifier("oauthRestClient")
    RestClient oauthRestClient(RestClient.Builder builder) {
        return builder.clone()
                .requestFactory(HttpTimeouts.factory(Duration.ofSeconds(3), Duration.ofSeconds(10)))
                .build();
    }

    /**
     * Siteverify do Turnstile (#880): timeout ainda mais curto —
     * a verificação fica no caminho do cadastro/login e uma
     * Cloudflare muda não pode segurar o fluxo; estourar o tempo
     * conta como token inválido (falha fechado).
     */
    @Bean
    @Qualifier("captchaRestClient")
    RestClient captchaRestClient(RestClient.Builder builder) {
        return builder.clone()
                .requestFactory(HttpTimeouts.factory(Duration.ofSeconds(2), Duration.ofSeconds(5)))
                .build();
    }
}
