package com.myportfy.media.infrastructure;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

import java.time.Duration;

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
                .requestFactory(HttpTimeouts.factory(
                        Duration.ofSeconds(3), Duration.ofSeconds(10)))
                .build();
    }

    @Bean
    @Qualifier("uploadRestClient")
    RestClient uploadRestClient(RestClient.Builder builder) {
        return builder.clone()
                .requestFactory(HttpTimeouts.factory(
                        Duration.ofSeconds(3), Duration.ofSeconds(30)))
                .build();
    }
}
