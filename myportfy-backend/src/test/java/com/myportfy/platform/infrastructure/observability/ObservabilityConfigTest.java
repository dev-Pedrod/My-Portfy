package com.myportfy.platform.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import io.micrometer.registry.otlp.OtlpConfig;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class ObservabilityConfigTest {

    private final GrafanaConfiguredCondition condition = new GrafanaConfiguredCondition();

    private MockEnvironment env(String endpoint, String instanceId, String token) {
        MockEnvironment env = new MockEnvironment();
        if (endpoint != null) env.setProperty("grafana.otlp-endpoint", endpoint);
        if (instanceId != null) env.setProperty("grafana.instance-id", instanceId);
        if (token != null) env.setProperty("grafana.api-token", token);
        return env;
    }

    private boolean matches(MockEnvironment env) {
        var context = org.mockito.Mockito.mock(org.springframework.context.annotation.ConditionContext.class);
        org.mockito.Mockito.when(context.getEnvironment()).thenReturn(env);
        return condition.matches(context, null);
    }

    @Test
    void semEnvsExportacaoDesligada() {
        assertThat(matches(env(null, null, null))).isFalse();
        assertThat(matches(env("", "", ""))).isFalse();
        assertThat(matches(env("https://otlp.example.net/otlp/v1/metrics", "123", null)))
                .isFalse();
        assertThat(matches(env("https://otlp.example.net/otlp/v1/metrics", " ", "token")))
                .isFalse();
        assertThat(new GrafanaProperties(null, null, null, null, null, null, null).enabled())
                .isFalse();
        assertThat(new GrafanaProperties("https://x", "1", "", null, null, null, null).enabled())
                .isFalse();
    }

    @Test
    void comEnvsExportacaoLigadaComPassoETimeoutCurtos() {
        String endpoint = "https://otlp-gateway-prod-us-central-0.grafana.net/otlp/v1/metrics";
        assertThat(matches(env(endpoint, "123456", "token-de-teste"))).isTrue();

        GrafanaProperties grafana = new GrafanaProperties(endpoint, "123456", "token-de-teste", null, null, null, null);
        assertThat(grafana.enabled()).isTrue();
        OtlpConfig config = ObservabilityConfig.otlpConfig(grafana, "dev");
        assertThat(config.url()).isEqualTo(endpoint);
        assertThat(config.step()).isEqualTo(Duration.ofSeconds(60));
        assertThat(config.connectTimeout()).isLessThanOrEqualTo(Duration.ofSeconds(5));
        assertThat(config.readTimeout()).isLessThanOrEqualTo(Duration.ofSeconds(5));
        String expected =
                "Basic " + Base64.getEncoder().encodeToString("123456:token-de-teste".getBytes(StandardCharsets.UTF_8));
        assertThat(config.headers()).containsEntry("Authorization", expected);
        assertThat(config.resourceAttributes())
                .containsEntry("service.name", "my-portfy")
                .containsEntry("deployment.environment", "dev");
        // Token nunca vaza em toString/log.
        assertThat(grafana.toString()).doesNotContain("token-de-teste");
    }

    @Test
    void metricaComLabelProibidaENegada() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        new ObservabilityConfig().cardinalityGuard().customize(registry);

        Counter.builder("myportfy.teste")
                .tag("event", "post_created")
                .register(registry)
                .increment();
        Counter.builder("myportfy.teste").tag("userId", "42").register(registry).increment();
        Counter.builder("myportfy.teste")
                .tag("username", "maria")
                .register(registry)
                .increment();
        Counter.builder("myportfy.teste")
                .tag("email", "maria@example.com")
                .register(registry)
                .increment();
        Counter.builder("myportfy.teste")
                .tag("url", "/posts/42")
                .register(registry)
                .increment();

        assertThat(registry.getMeters()).hasSize(1);
        assertThat(registry.get("myportfy.teste").counter().count()).isEqualTo(1.0);
    }
}
