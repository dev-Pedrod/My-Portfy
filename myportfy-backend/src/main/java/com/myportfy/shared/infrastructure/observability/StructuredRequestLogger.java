package com.myportfy.shared.infrastructure.observability;

import io.opentelemetry.api.OpenTelemetry;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.logs.Logger;
import io.opentelemetry.api.logs.Severity;
import io.opentelemetry.context.Context;
import org.slf4j.LoggerFactory;
import org.slf4j.spi.LoggingEventBuilder;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Log estruturado de request (etapa 2): uma linha JSON por request no
 * console (formato ECS do Spring Boot, com traceId/spanId do MDC) e,
 * somente com o Grafana configurado, o mesmo evento exportado via
 * OTLP para o Loki com o traceId do span — é a ponte trace -&gt; log.
 *
 * <p>Campos fechados e sem dado pessoal: método, template da rota
 * (nunca a URL crua, que carrega username/id), status e duração.
 * Nada de corpo, query string, header, token, e-mail ou SQL. Os logs
 * legados da aplicação <b>não</b> são exportados: vários ainda citam
 * username/e-mail na mensagem e ficariam expostos no Loki; eles
 * seguem só no console do Render.
 */
@Component
class StructuredRequestLogger {

    private static final org.slf4j.Logger log =
            LoggerFactory.getLogger(StructuredRequestLogger.class);

    static final String EVENT = "http_request";
    /** Rota de request sem handler mapeado (401/404 antes do MVC). */
    static final String UNMATCHED_ROUTE = "unmatched";

    private final GrafanaProperties grafana;
    private final ObjectProvider<OpenTelemetry> openTelemetry;
    private volatile Logger otelLogger;

    StructuredRequestLogger(GrafanaProperties grafana,
                            ObjectProvider<OpenTelemetry> openTelemetry) {
        this.grafana = grafana;
        this.openTelemetry = openTelemetry;
    }

    /**
     * Campos do evento, na ordem em que saem no JSON. Chaves fechadas:
     * nenhum identificador de usuário/post, URL crua ou SQL entra aqui
     * (teste garante a lista).
     */
    static Map<String, Object> fields(String method, String route, int status,
                                      long durationMs, String traceId, String spanId) {
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("event", EVENT);
        fields.put("method", method);
        fields.put("route", route == null || route.isBlank() ? UNMATCHED_ROUTE : route);
        fields.put("status", status);
        fields.put("duration_ms", durationMs);
        if (traceId != null && !traceId.isBlank()) {
            fields.put("trace_id", traceId);
        }
        if (spanId != null && !spanId.isBlank()) {
            fields.put("span_id", spanId);
        }
        return fields;
    }

    void logRequest(String method, String route, int status, long durationMs,
                    String traceId, String spanId) {
        Map<String, Object> fields = fields(method, route, status, durationMs, traceId, spanId);
        LoggingEventBuilder builder = status >= 500 ? log.atError()
                : status >= 400 ? log.atWarn() : log.atInfo();
        fields.forEach(builder::addKeyValue);
        // Mensagem estável e sem dado pessoal: o detalhe vai nos campos.
        builder.log(EVENT);
        if (grafana.enabled()) {
            exportToLoki(fields, status);
        }
    }

    /**
     * OTLP logs para o Loki. O contexto atual carrega o span da
     * request, então o registro nasce com traceId/spanId e o Grafana
     * liga trace -&gt; log sem campo manual. Falha de exportação nunca
     * quebra a request: o batch é assíncrono e limitado, e qualquer
     * erro aqui é engolido de propósito.
     */
    private void exportToLoki(Map<String, Object> fields, int status) {
        try {
            Logger logger = otelLogger;
            if (logger == null) {
                OpenTelemetry otel = openTelemetry.getIfAvailable();
                if (otel == null) {
                    return;
                }
                logger = otel.getLogsBridge().loggerBuilder("my-portfy.request").build();
                otelLogger = logger;
            }
            var record = logger.logRecordBuilder()
                    .setContext(Context.current())
                    .setSeverity(status >= 500 ? Severity.ERROR
                            : status >= 400 ? Severity.WARN : Severity.INFO)
                    .setSeverityText(status >= 500 ? "ERROR"
                            : status >= 400 ? "WARN" : "INFO")
                    .setBody(EVENT);
            fields.forEach((key, value) -> {
                if (value instanceof Number number) {
                    record.setAttribute(AttributeKey.longKey(key), number.longValue());
                } else {
                    record.setAttribute(AttributeKey.stringKey(key), String.valueOf(value));
                }
            });
            record.emit();
        } catch (Exception e) {
            // Observabilidade nunca derruba request nem polui o log.
        }
    }
}
