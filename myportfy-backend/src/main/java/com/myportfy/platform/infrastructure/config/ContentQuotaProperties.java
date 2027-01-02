package com.myportfy.platform.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Cotas de escrita por conta (envs CONTENT_QUOTA_*), contra spam/fan-out. */
@ConfigurationProperties("content-quota")
public record ContentQuotaProperties(int postsPerDay, int commentsPerMinute, int portfolioMaxChars) {
    public ContentQuotaProperties {
        if (postsPerDay <= 0) postsPerDay = 50;
        if (commentsPerMinute <= 0) commentsPerMinute = 10;
        if (portfolioMaxChars <= 0) portfolioMaxChars = 262144;
    }
}
