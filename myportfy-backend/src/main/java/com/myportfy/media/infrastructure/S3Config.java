package com.myportfy.media.infrastructure;

import com.myportfy.media.infrastructure.AwsProperties;
import com.myportfy.media.infrastructure.S3Properties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.core.client.config.ClientOverrideConfiguration;
import software.amazon.awssdk.http.apache.ApacheHttpClient;

import java.time.Duration;

/**
 * Cliente S3 do AWS SDK v2. Mantém compatibilidade com as properties atuais
 * ({@code aws.access-key-id} / {@code aws.secret-access-key}, vindas das envs
 * AWS_KEY_ID / AWS_SECRET_KEY). Se elas estiverem vazias, o SDK usa a cadeia
 * padrão de credenciais (envs AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY,
 * arquivo ~/.aws, IAM role etc.).
 */
@Configuration
public class S3Config {

    private final String awsId;
    private final String awsKey;
    private final String region;

    public S3Config(AwsProperties aws, S3Properties s3) {
        this.awsId = aws.accessKeyId();
        this.awsKey = aws.secretAccessKey();
        this.region = s3.region();
    }

    @Bean
    public S3Client s3Client() {
        var builder = S3Client.builder().region(Region.of(region))
                // Provedor mudo não segura a thread: conectar em 3s,
                // chamada inteira em 30s (upload de até 5MB).
                .httpClientBuilder(ApacheHttpClient.builder()
                        .connectionTimeout(Duration.ofSeconds(3))
                        .socketTimeout(Duration.ofSeconds(30)))
                .overrideConfiguration(ClientOverrideConfiguration.builder()
                        .apiCallTimeout(Duration.ofSeconds(30))
                        .apiCallAttemptTimeout(Duration.ofSeconds(30))
                        .build());
        if (awsId != null && !awsId.isBlank() && awsKey != null && !awsKey.isBlank()) {
            builder.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(awsId, awsKey)));
        }
        return builder.build();
    }
}
