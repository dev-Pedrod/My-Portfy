package com.myportfy.platform.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** URL pública do front (FRONT_BASE_URL): CORS e links de e-mail. */
@ConfigurationProperties("app")
public record AppProperties(String frontBaseUrl) {}
