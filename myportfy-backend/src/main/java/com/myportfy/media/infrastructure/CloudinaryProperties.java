package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("cloudinary")
public record CloudinaryProperties(String cloudName, String apiKey, String apiSecret,
                                   @DefaultValue("https://api.cloudinary.com/v1_1") String baseUrl) {
}
