package com.myportfy.shared.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** URLs públicas da API e do front (BASE_URL/FRONT_BASE_URL). */
@ConfigurationProperties("app")
public record AppProperties(String baseUrl, String frontBaseUrl) {
}
