package com.myportfy.platform.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.trace.SpanKind;
import io.opentelemetry.context.Context;
import io.opentelemetry.sdk.logs.LogRecordProcessor;
import io.opentelemetry.sdk.trace.SpanProcessor;
import io.opentelemetry.sdk.trace.samplers.Sampler;
import io.opentelemetry.sdk.trace.samplers.SamplingDecision;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

/**
 * Liga/desliga da etapa 2: sem as envs do Grafana nenhum processador
 * de span/log existe e o sampler descarta; com as envs, tail sampling
 * e exportação de logs ligam. Endpoints de traces/logs derivam do de
 * métricas e a amostragem tem padrões seguros.
 */
class TracingConfigTest {

    @Configuration
    @EnableConfigurationProperties(GrafanaProperties.class)
    static class TestConfig {}

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(TracingConfig.class, TestConfig.class)
            .withBean(StructuredRequestLogger.class, () -> mock(StructuredRequestLogger.class))
            .withBean(io.micrometer.tracing.Tracer.class, () -> io.micrometer.tracing.Tracer.NOOP)
            .withBean(
                    io.opentelemetry.sdk.resources.Resource.class, io.opentelemetry.sdk.resources.Resource::getDefault);

    private static SamplingDecision decision(Sampler sampler) {
        return sampler.shouldSample(
                        Context.root(),
                        "0123456789abcdef0123456789abcdef",
                        "GET /posts",
                        SpanKind.SERVER,
                        Attributes.empty(),
                        List.of())
                .getDecision();
    }

    @Test
    void semEnvsNadaExportaESamplerDescarta() {
        runner.run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBeansOfType(SpanProcessor.class)).isEmpty();
            assertThat(context.getBeansOfType(LogRecordProcessor.class)).isEmpty();
            assertThat(decision(context.getBean(Sampler.class))).isEqualTo(SamplingDecision.DROP);
        });
    }

    @Test
    void comEnvsTailSamplingELogsLigam() {
        runner.withPropertyValues(
                        "grafana.otlp-endpoint=http://127.0.0.1:9/otlp/v1/metrics",
                        "grafana.instance-id=123456",
                        "grafana.api-token=token-de-teste")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context.getBeansOfType(SpanProcessor.class).values())
                            .hasSize(1)
                            .first()
                            .isInstanceOf(TailSamplingSpanProcessor.class);
                    assertThat(context.getBeansOfType(LogRecordProcessor.class)).hasSize(1);
                    // Sampler registra tudo; quem decide é o tail sampling.
                    assertThat(decision(context.getBean(Sampler.class))).isEqualTo(SamplingDecision.RECORD_AND_SAMPLE);
                });
    }

    @Test
    void endpointsDeTracesELogsDerivamDoDeMetricas() {
        GrafanaProperties grafana = new GrafanaProperties(
                "https://otlp-gateway-prod-us-central-0.grafana.net/otlp/v1/metrics",
                "123456",
                "token-de-teste",
                null,
                null,
                null,
                null);
        assertThat(grafana.resolvedTracesEndpoint())
                .isEqualTo("https://otlp-gateway-prod-us-central-0.grafana.net/otlp/v1/traces");
        assertThat(grafana.resolvedLogsEndpoint())
                .isEqualTo("https://otlp-gateway-prod-us-central-0.grafana.net/otlp/v1/logs");

        GrafanaProperties base = new GrafanaProperties(
                "https://otlp-gateway-prod-us-central-0.grafana.net/otlp/",
                "123456",
                "token-de-teste",
                null,
                null,
                null,
                null);
        assertThat(base.resolvedTracesEndpoint()).endsWith("/otlp/v1/traces");

        GrafanaProperties override = new GrafanaProperties(
                "https://otlp-gateway-prod-us-central-0.grafana.net/otlp/v1/metrics",
                "123456",
                "token-de-teste",
                "https://traces.example.net/v1/traces",
                "https://logs.example.net/v1/logs",
                null,
                null);
        assertThat(override.resolvedTracesEndpoint()).isEqualTo("https://traces.example.net/v1/traces");
        assertThat(override.resolvedLogsEndpoint()).isEqualTo("https://logs.example.net/v1/logs");
    }

    @Test
    void amostragemPadraoEClamp() {
        GrafanaProperties padrao = new GrafanaProperties("https://x/otlp/v1/metrics", "1", "t", null, null, null, null);
        assertThat(padrao.resolvedSamplingRatio()).isEqualTo(0.10);
        assertThat(padrao.resolvedSlowThreshold()).isEqualTo(Duration.ofSeconds(1));

        GrafanaProperties exagerado =
                new GrafanaProperties("https://x/otlp/v1/metrics", "1", "t", null, null, 5.0, -10L);
        assertThat(exagerado.resolvedSamplingRatio()).isEqualTo(1.0);
        assertThat(exagerado.resolvedSlowThreshold()).isEqualTo(Duration.ofMillis(1));

        GrafanaProperties negativo =
                new GrafanaProperties("https://x/otlp/v1/metrics", "1", "t", null, null, -1.0, 250L);
        assertThat(negativo.resolvedSamplingRatio()).isEqualTo(0.0);
        assertThat(negativo.resolvedSlowThreshold()).isEqualTo(Duration.ofMillis(250));
    }
}
