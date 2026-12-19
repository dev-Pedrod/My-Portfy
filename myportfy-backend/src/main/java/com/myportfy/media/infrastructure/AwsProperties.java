package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Credenciais AWS explícitas (AWS_KEY_ID/AWS_SECRET_KEY); vazias = cadeia padrão do SDK. */
@ConfigurationProperties("aws")
public record AwsProperties(String accessKeyId, String secretAccessKey) {
}
