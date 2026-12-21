package com.myportfy.shared.infrastructure.observability;

import io.micrometer.tracing.Tracer;
import io.opentelemetry.exporter.otlp.http.logs.OtlpHttpLogRecordExporter;
import io.opentelemetry.exporter.otlp.http.trace.OtlpHttpSpanExporter;
import io.opentelemetry.context.Context;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.logs.LogRecordProcessor;
import io.opentelemetry.sdk.logs.ReadWriteLogRecord;
import io.opentelemetry.sdk.logs.SdkLoggerProvider;
import io.opentelemetry.sdk.logs.SdkLoggerProviderBuilder;
import io.opentelemetry.sdk.resources.Resource;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import io.opentelemetry.sdk.trace.SdkTracerProviderBuilder;
import io.opentelemetry.sdk.logs.export.BatchLogRecordProcessor;
import io.opentelemetry.sdk.trace.SpanProcessor;
import io.opentelemetry.sdk.trace.export.BatchSpanProcessor;
import io.opentelemetry.sdk.trace.samplers.Sampler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.actuate.autoconfigure.logging.SdkLoggerProviderBuilderCustomizer;
import org.springframework.boot.actuate.autoconfigure.tracing.SdkTracerProviderBuilderCustomizer;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

import jakarta.servlet.DispatcherType;
import java.time.Duration;

/**
 * Traces e logs correlacionados (etapa 2 da observabilidade):
 * Micrometer Tracing/OpenTelemetry exportando por OTLP para o Tempo
 * e o log estruturado de request para o Loki, no mesmo padrão
 * liga/desliga da etapa 1 — sem as envs {@code GRAFANA_CLOUD_*} nada
 * é exportado e o sampler fica desligado.
 *
 * <p>Amostragem: com a exportação ligada o sampler registra tudo e
 * quem decide é o {@link TailSamplingSpanProcessor} (erros e lentas
 * sempre, fração base do restante), porque no início da request
 * ainda não se sabe se ela vai falhar ou demorar. Sem Grafana o
 * sampler é {@code alwaysOff}: nenhum span é gravado, só o traceId
 * continua no log para correlação local.
 *
 * <p>Os exportadores não viram beans de propósito: o Spring Boot
 * criaria um {@code BatchSpanProcessor}/{@code BatchLogRecordProcessor}
 * padrão (fila de 2048) para qualquer bean exportador. Aqui os batchs
 * são montados à mão com filas pequenas, timeouts curtos e gzip —
 * observabilidade nunca segura thread de request nem estoura a
 * memória do container free. O Actuator web continua mínimo
 * (health/info); nenhum endpoint novo é exposto.
 */
@Configuration
public class TracingConfig {

    private static final Logger log = LoggerFactory.getLogger(TracingConfig.class);

    /** Fila do batch de spans: teto de memória da exportação. */
    static final int SPAN_QUEUE_SIZE = 512;
    /** Fila do batch de logs de request. */
    static final int LOG_QUEUE_SIZE = 512;
    static final int MAX_EXPORT_BATCH = 128;
    /** Exportação a cada 5s: trace de erro aparece quase em tempo real. */
    static final Duration EXPORT_DELAY = Duration.ofSeconds(5);
    static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    static final Duration EXPORT_TIMEOUT = Duration.ofSeconds(5);

    /**
     * Sampler conforme o Grafana: ligado registra tudo (a decisão é
     * do tail sampling); desligado não grava span nenhum. Este bean
     * substitui o sampler padrão do Boot (probabilidade fixa), que
     * descartaria erro/lenta na mesma proporção do tráfego normal.
     */
    @Bean
    public Sampler tracingSampler(GrafanaProperties grafana) {
        return grafana.enabled() ? Sampler.alwaysOn() : Sampler.alwaysOff();
    }

    /**
     * Provider de traces próprio para controlar exatamente quais
     * processadores recebem span: só o tail sampling (quando o
     * Grafana está configurado). O provider padrão do Boot recolhe
     * todo bean {@link SpanProcessor}, incluindo o
     * {@code BatchSpanProcessor} que ele mesmo cria com um exportador
     * composto vazio — cada span seria copiado para uma fila morta de
     * 2048 posições. Sem as envs, nenhum processador é ligado e
     * nenhum span sai da aplicação.
     */
    @Bean(destroyMethod = "shutdown")
    public SdkTracerProvider sdkTracerProvider(
            Resource resource, Sampler sampler,
            ObjectProvider<SpanProcessor> processors,
            ObjectProvider<SdkTracerProviderBuilderCustomizer> customizers) {
        SdkTracerProviderBuilder builder = SdkTracerProvider.builder()
                .setResource(resource)
                .setSampler(sampler);
        processors.orderedStream()
                .filter(processor -> !(processor instanceof BatchSpanProcessor))
                .forEach(builder::addSpanProcessor);
        customizers.orderedStream().forEach(customizer -> customizer.customize(builder));
        return builder.build();
    }

    /**
     * Processador de spans somente com o Grafana configurado; sem as
     * envs ele não existe e o provider acima fica sem saída.
     */
    @Bean
    @Conditional(GrafanaConfiguredCondition.class)
    public SpanProcessor tailSamplingSpanProcessor(GrafanaProperties grafana) {
        OtlpHttpSpanExporter exporter = OtlpHttpSpanExporter.builder()
                .setEndpoint(grafana.resolvedTracesEndpoint())
                .addHeader("Authorization", grafana.authorizationHeader())
                .setCompression("gzip")
                .setConnectTimeout(CONNECT_TIMEOUT)
                .setTimeout(EXPORT_TIMEOUT)
                .build();
        BatchSpanProcessor batch = BatchSpanProcessor.builder(exporter)
                .setMaxQueueSize(SPAN_QUEUE_SIZE)
                .setMaxExportBatchSize(MAX_EXPORT_BATCH)
                .setScheduleDelay(EXPORT_DELAY)
                .setExporterTimeout(EXPORT_TIMEOUT)
                .build();
        log.info("Exportação de traces OTLP ativa para {} "
                        + "(erros/lentas sempre, base {}%).",
                grafana.resolvedTracesEndpoint(),
                Math.round(grafana.resolvedSamplingRatio() * 100));
        return new TailSamplingSpanProcessor(batch,
                grafana.resolvedSamplingRatio(), grafana.resolvedSlowThreshold());
    }

    /**
     * Provider de logs próprio, pelo mesmo motivo do de traces: só o
     * processador de request (quando configurado) recebe registro; o
     * batch noop que o Boot cria como bean fica fora do caminho.
     */
    @Bean(destroyMethod = "shutdown")
    public SdkLoggerProvider sdkLoggerProvider(
            Resource resource,
            ObjectProvider<LogRecordProcessor> processors,
            ObjectProvider<SdkLoggerProviderBuilderCustomizer> customizers) {
        SdkLoggerProviderBuilder builder = SdkLoggerProvider.builder()
                .setResource(resource);
        processors.orderedStream()
                .filter(processor -> !(processor instanceof BatchLogRecordProcessor))
                .forEach(builder::addLogRecordProcessor);
        customizers.orderedStream().forEach(customizer -> customizer.customize(builder));
        return builder.build();
    }

    /**
     * Processador do log estruturado de request para o Loki, somente
     * com o Grafana configurado. Só o evento de request é exportado
     * (ver {@link StructuredRequestLogger}); log legado com dado
     * pessoal não sai da aplicação. O wrapper distingue este batch do
     * batch noop do Boot no provider acima.
     */
    @Bean
    @Conditional(GrafanaConfiguredCondition.class)
    public LogRecordProcessor requestLogProcessor(GrafanaProperties grafana) {
        OtlpHttpLogRecordExporter exporter = OtlpHttpLogRecordExporter.builder()
                .setEndpoint(grafana.resolvedLogsEndpoint())
                .addHeader("Authorization", grafana.authorizationHeader())
                .setCompression("gzip")
                .setConnectTimeout(CONNECT_TIMEOUT)
                .setTimeout(EXPORT_TIMEOUT)
                .build();
        log.info("Exportação de logs de request OTLP ativa para {}.",
                grafana.resolvedLogsEndpoint());
        BatchLogRecordProcessor batch = BatchLogRecordProcessor.builder(exporter)
                .setMaxQueueSize(LOG_QUEUE_SIZE)
                .setMaxExportBatchSize(MAX_EXPORT_BATCH)
                .setScheduleDelay(EXPORT_DELAY)
                .setExporterTimeout(EXPORT_TIMEOUT)
                .build();
        return new RequestLogProcessor(batch);
    }

    /** Delega ao batch de logs de request; ver {@link #sdkLoggerProvider}. */
    private record RequestLogProcessor(BatchLogRecordProcessor delegate)
            implements LogRecordProcessor {

        @Override
        public void onEmit(Context context, ReadWriteLogRecord logRecord) {
            delegate.onEmit(context, logRecord);
        }

        @Override
        public CompletableResultCode shutdown() {
            return delegate.shutdown();
        }

        @Override
        public CompletableResultCode forceFlush() {
            return delegate.forceFlush();
        }
    }

    /**
     * Log de request logo depois do filtro de observation do MVC
     * (ordem {@code HIGHEST_PRECEDENCE + 1}), para o span já existir
     * e o template da rota estar resolvido ao final da cadeia.
     */
    @Bean
    public FilterRegistrationBean<RequestLoggingFilter> requestLoggingFilter(
            StructuredRequestLogger requestLogger, ObjectProvider<Tracer> tracer) {
        FilterRegistrationBean<RequestLoggingFilter> registration =
                new FilterRegistrationBean<>(new RequestLoggingFilter(requestLogger, tracer));
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 2);
        registration.setDispatcherTypes(DispatcherType.REQUEST);
        return registration;
    }
}
