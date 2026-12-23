package com.myportfy.authentication.infrastructure.security;

import com.myportfy.platform.infrastructure.config.AppProperties;
import java.util.Arrays;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/** CORS da API: origem única do front, com credenciais (cookie httpOnly). */
@Configuration
public class CorsConfig {

    private final String allowedOrigin;

    public CorsConfig(AppProperties appProperties) {
        this.allowedOrigin = appProperties.frontBaseUrl();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        // Origem única do front; allowCredentials é necessário para o
        // cookie httpOnly de autenticação trafegar nas requisições.
        configuration.setAllowedOrigins(List.of(allowedOrigin));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(Arrays.asList("Authorization", "user_public_id", "Retry-After"));
        configuration.setAllowCredentials(true);
        final UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
