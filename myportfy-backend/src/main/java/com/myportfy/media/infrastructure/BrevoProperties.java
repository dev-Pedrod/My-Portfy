package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("brevo")
public record BrevoProperties(String apiKey,
                              @DefaultValue("https://api.brevo.com") String baseUrl,
                              @DefaultValue("0") Long notificationTemplateId) {

    @ConstructorBinding
    public BrevoProperties {
    }

    public BrevoProperties(String apiKey, String baseUrl) {
        this(apiKey, baseUrl, 0L);
    }
}
