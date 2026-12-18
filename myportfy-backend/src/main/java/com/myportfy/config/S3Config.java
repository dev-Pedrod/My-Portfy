package com.myportfy.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/**
 * Cliente S3 do AWS SDK v2. Mantém compatibilidade com as properties atuais
 * ({@code aws.access_key_id} / {@code aws.secret_access_key}, vindas das envs
 * AWS_KEY_ID / AWS_SECRET_KEY). Se elas estiverem vazias, o SDK usa a cadeia
 * padrão de credenciais (envs AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY,
 * arquivo ~/.aws, IAM role etc.).
 */
@Configuration
public class S3Config {

    private final String awsId;
    private final String awsKey;
    private final String region;

    public S3Config(@Value("${aws.access_key_id:}") String awsId,
                    @Value("${aws.secret_access_key:}") String awsKey,
                    @Value("${s3.region:us-east-1}") String region) {
        this.awsId = awsId;
        this.awsKey = awsKey;
        this.region = region;
    }

    @Bean
    public S3Client s3Client() {
        var builder = S3Client.builder().region(Region.of(region));
        if (awsId != null && !awsId.isBlank() && awsKey != null && !awsKey.isBlank()) {
            builder.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(awsId, awsKey)));
        }
        return builder.build();
    }
}
