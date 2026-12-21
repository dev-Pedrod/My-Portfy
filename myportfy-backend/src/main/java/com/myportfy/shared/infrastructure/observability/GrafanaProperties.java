package com.myportfy.shared.infrastructure.observability;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;

/**
 * Exportação para o Grafana Cloud (OTLP), opcional e plug-and-play
 * como os provedores de e-mail/imagem: sem endpoint, instance id e
 * token a aplicação sobe igual e nada é exportado (métricas da
 * etapa 1, traces/logs da etapa 2).
 *
 * <ul>
 *   <li>{@code GRAFANA_CLOUD_OTLP_ENDPOINT}: URL completa de métricas
 *       do gateway OTLP da stack, ex.:
 *       {@code https://otlp-gateway-<regiao>.grafana.net/otlp/v1/metrics}.
 *       Os endpoints de traces/logs são derivados dela
 *       ({@code /v1/traces}, {@code /v1/logs}) e podem ser
 *       sobrescritos por {@code GRAFANA_CLOUD_OTLP_TRACES_ENDPOINT} /
 *       {@code GRAFANA_CLOUD_OTLP_LOGS_ENDPOINT}.</li>
 *   <li>{@code GRAFANA_CLOUD_INSTANCE_ID}: id numérico da instância
 *       (Connections &gt; OTLP na stack do Grafana Cloud)</li>
 *   <li>{@code GRAFANA_CLOUD_API_TOKEN}: token de access policy com
 *       escrita de métricas, traces e logs; nunca vai para o
 *       repositório nem log</li>
 *   <li>{@code GRAFANA_TRACING_SAMPLING_RATIO}: fração base de traces
 *       normais exportados (padrão 0.10); erros e requests lentas são
 *       sempre exportados (tail sampling, ver
 *       {@link TailSamplingSpanProcessor})</li>
 *   <li>{@code GRAFANA_TRACING_SLOW_THRESHOLD_MS}: duração a partir da
 *       qual uma request conta como lenta (padrão 1000 ms)</li>
 * </ul>
 */
@ConfigurationProperties("grafana")
public record GrafanaProperties(String otlpEndpoint, String instanceId, String apiToken,
                                String tracesEndpoint, String logsEndpoint,
                                Double samplingRatio, Long slowThresholdMs) {

    /** Amostragem base padrão: 10% do tráfego normal. */
    static final double DEFAULT_SAMPLING_RATIO = 0.10;
    /** Request lenta a partir de 1s (alerta de p95 é 2s na etapa 1). */
    static final long DEFAULT_SLOW_THRESHOLD_MS = 1_000;

    /** Exportação só liga com as três envs principais preenchidas. */
    public boolean enabled() {
        return present(otlpEndpoint) && present(instanceId) && present(apiToken);
    }

    private static boolean present(String value) {
        return value != null && !value.isBlank();
    }

    /** Endpoint OTLP de traces: explícito ou derivado do de métricas. */
    public String resolvedTracesEndpoint() {
        return present(tracesEndpoint) ? tracesEndpoint.trim()
                : deriveSignalEndpoint(otlpEndpoint, "traces");
    }

    /** Endpoint OTLP de logs: explícito ou derivado do de métricas. */
    public String resolvedLogsEndpoint() {
        return present(logsEndpoint) ? logsEndpoint.trim()
                : deriveSignalEndpoint(otlpEndpoint, "logs");
    }

    /**
     * O gateway OTLP do Grafana Cloud serve os três sinais no mesmo
     * host: troca {@code /v1/metrics} por {@code /v1/<sinal>}. Se o
     * endpoint configurado for só a base ({@code .../otlp}), anexa o
     * caminho do sinal. Qualquer outro formato é usado como está —
     * nesse caso o override explícito é o caminho certo.
     */
    static String deriveSignalEndpoint(String endpoint, String signal) {
        if (!present(endpoint)) {
            return endpoint;
        }
        String trimmed = endpoint.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        if (trimmed.endsWith("/v1/metrics")) {
            return trimmed.substring(0, trimmed.length() - "metrics".length()) + signal;
        }
        if (trimmed.endsWith("/otlp")) {
            return trimmed + "/v1/" + signal;
        }
        return trimmed;
    }

    /** Fração base de amostragem, sempre entre 0 e 1. */
    public double resolvedSamplingRatio() {
        if (samplingRatio == null || samplingRatio.isNaN()) {
            return DEFAULT_SAMPLING_RATIO;
        }
        return Math.max(0.0, Math.min(1.0, samplingRatio));
    }

    /** Limiar de request lenta, sempre positivo. */
    public Duration resolvedSlowThreshold() {
        long ms = slowThresholdMs == null ? DEFAULT_SLOW_THRESHOLD_MS : slowThresholdMs;
        return Duration.ofMillis(Math.max(1, ms));
    }

    /** Header {@code Authorization: Basic base64(instanceId:token)} do Grafana Cloud. */
    String authorizationHeader() {
        String credentials = instanceId.trim() + ":" + apiToken.trim();
        return "Basic " + Base64.getEncoder()
                .encodeToString(credentials.getBytes(StandardCharsets.UTF_8));
    }

    /** Token nunca aparece em log/toString. */
    @Override
    public String toString() {
        return "GrafanaProperties[enabled=" + enabled() + "]";
    }
}
