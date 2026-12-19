package com.myportfy.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("resend")
public record ResendProperties(String apiKey,
                               @DefaultValue("https://api.resend.com") String baseUrl) {
}
