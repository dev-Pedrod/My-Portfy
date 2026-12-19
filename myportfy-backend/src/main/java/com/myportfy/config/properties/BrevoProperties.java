package com.myportfy.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("brevo")
public record BrevoProperties(String apiKey,
                              @DefaultValue("https://api.brevo.com") String baseUrl) {
}
