package com.myportfy.platform.infrastructure.observability;

import com.myportfy.platform.infrastructure.cache.DistributedCache;
import io.micrometer.core.instrument.Clock;
import io.micrometer.core.instrument.FunctionCounter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.Meter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import io.micrometer.core.instrument.config.MeterFilter;
import io.micrometer.registry.otlp.OtlpConfig;
import io.micrometer.registry.otlp.OtlpMeterRegistry;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.actuate.autoconfigure.metrics.MeterRegistryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * Métricas do backend (etapa 1 da observabilidade): Micrometer coleta
 * RED (http.server.requests por template de rota), JVM/processo,
 * Hikari e as métricas customizadas (cache, provedores, negócio,
 * login); o push OTLP para o Grafana Cloud só existe com as envs
 * {@code GRAFANA_CLOUD_*} preenchidas. Sem elas, nenhum registry de
 * exportação é criado e a aplicação funciona igual.
 *
 * <p>O Actuator web continua mínimo (health/info em
 * application.properties): métrica sai por push autenticado, nunca
 * por endpoint público.
 */
@Configuration
public class ObservabilityConfig {

    private static final Logger log = LoggerFactory.getLogger(ObservabilityConfig.class);

    /** Push a cada 60s: granularidade suficiente e barata no free tier. */
    static final Duration EXPORT_STEP = Duration.ofSeconds(60);
    /** Timeout curto: observabilidade nunca segura thread nem atrasa request. */
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);

    static final Duration READ_TIMEOUT = Duration.ofSeconds(5);

    /**
     * Labels proibidas em qualquer métrica: identificam pessoa ou
     * explodem a cardinalidade. O filtro nega a métrica inteira se
     * alguma aparecer, como rede de segurança além da revisão.
     */
    static final Set<String> FORBIDDEN_TAG_KEYS = Set.of(
            "userid",
            "user_id",
            "postid",
            "post_id",
            "commentid",
            "comment_id",
            "username",
            "email",
            "ip",
            "url",
            "path",
            "token",
            "sql");

    /**
     * Registry OTLP somente com as três envs do Grafana Cloud. A
     * exportação automática do Boot está desligada em
     * application.properties para ele não tentar push em localhost
     * sem configuração; este bean é o único caminho de saída.
     */
    @Bean(destroyMethod = "close")
    @Conditional(GrafanaConfiguredCondition.class)
    public OtlpMeterRegistry otlpMeterRegistry(GrafanaProperties grafana, Environment environment) {
        String profile = environment.getProperty("APP_PROFILE", "dev");
        OtlpMeterRegistry registry = new OtlpMeterRegistry(otlpConfig(grafana, profile), Clock.SYSTEM);
        // Endpoint sem credencial pode ir ao log; token, nunca.
        log.info(
                "Exportação de métricas OTLP ativa para {} (passo {}s).",
                grafana.otlpEndpoint().trim(),
                EXPORT_STEP.toSeconds());
        return registry;
    }

    static OtlpConfig otlpConfig(GrafanaProperties grafana, String profile) {
        return new OtlpConfig() {
            @Override
            public String get(String key) {
                return null;
            }

            @Override
            public String url() {
                return grafana.otlpEndpoint().trim();
            }

            @Override
            public Duration step() {
                return EXPORT_STEP;
            }

            @Override
            public Duration connectTimeout() {
                return CONNECT_TIMEOUT;
            }

            @Override
            public Duration readTimeout() {
                return READ_TIMEOUT;
            }

            @Override
            public Map<String, String> headers() {
                return Map.of("Authorization", grafana.authorizationHeader());
            }

            @Override
            public Map<String, String> resourceAttributes() {
                return Map.of("service.name", "my-portfy", "deployment.environment", profile);
            }
        };
    }

    /** Cardinalidade segura: sem label proibida e teto de rotas no RED. */
    @Bean
    public MeterRegistryCustomizer<MeterRegistry> cardinalityGuard() {
        return registry -> registry.config()
                .meterFilter(MeterFilter.deny(ObservabilityConfig::hasForbiddenTag))
                .meterFilter(MeterFilter.maximumAllowableTags("http.server.requests", "uri", 100, MeterFilter.deny()));
    }

    static boolean hasForbiddenTag(Meter.Id id) {
        return id.getTags().stream()
                .anyMatch(tag -> FORBIDDEN_TAG_KEYS.contains(tag.getKey().toLowerCase()));
    }

    /**
     * Cache distribuído: hit/miss/erro dos contadores que o
     * DistributedCache já mantém (sem custo novo no caminho quente)
     * e se o Redis está ligado. Latência da operação é o timer
     * {@code myportfy.cache.operation} registrado no próprio cache.
     */
    @Bean
    public MeterBinder cacheMetrics(DistributedCache cache) {
        return registry -> {
            FunctionCounter.builder("myportfy.cache.requests", cache, DistributedCache::hits)
                    .description("Leituras do cache distribuído por resultado")
                    .tag("result", "hit")
                    .register(registry);
            FunctionCounter.builder("myportfy.cache.requests", cache, DistributedCache::misses)
                    .description("Leituras do cache distribuído por resultado")
                    .tag("result", "miss")
                    .register(registry);
            FunctionCounter.builder("myportfy.cache.requests", cache, DistributedCache::errors)
                    .description("Leituras do cache distribuído por resultado")
                    .tag("result", "error")
                    .register(registry);
            Gauge.builder("myportfy.cache.enabled", cache, c -> c.enabled() ? 1 : 0)
                    .description("1 quando o Redis está configurado")
                    .register(registry);
        };
    }
}
