package com.myportfy.media.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("s3")
public record S3Properties(String bucket, @DefaultValue("us-east-1") String region) {
}
