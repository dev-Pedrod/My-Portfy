package com.myportfy.shared.infrastructure.config;

import com.fasterxml.jackson.core.StreamReadConstraints;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Limites de leitura JSON: profundidade e tamanho de string bem
 * abaixo do padrão do Jackson, ainda folgados para o maior
 * payload legítimo (portfólio completo do editor).
 */
@Configuration
public class JacksonLimitsConfig {

    @Bean
    Jackson2ObjectMapperBuilderCustomizer jsonLimits() {
        return builder -> builder.postConfigurer(mapper ->
                mapper.getFactory().setStreamReadConstraints(
                        StreamReadConstraints.builder()
                                .maxNestingDepth(100)
                                .maxStringLength(1_000_000)
                                .build()));
    }
}
