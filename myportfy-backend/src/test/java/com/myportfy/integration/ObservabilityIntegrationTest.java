package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.registry.otlp.OtlpMeterRegistry;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationContext;

/**
 * Etapas 1+2 da observabilidade sem envs do Grafana: aplicação sobe,
 * Actuator web mínimo (health/info), nenhum endpoint de métricas
 * público, nenhum registry/exportador OTLP e log de request
 * estruturado local com template da rota.
 */
@ExtendWith(OutputCaptureExtension.class)
class ObservabilityIntegrationTest extends IntegrationTestSupport {

    @Autowired
    ApplicationContext context;

    @Autowired
    MeterRegistry meters;

    @Test
    void actuatorMinimoPublicoSemDetalhes() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist())
                .andExpect(jsonPath("$.details").doesNotExist());
        mockMvc.perform(get("/actuator/info")).andExpect(status().isOk());
        mockMvc.perform(get("/health")).andExpect(status().isOk());
    }

    @Test
    void metricasNaoSaoExpostasNaWeb() throws Exception {
        // Não expostos: 404 (endpoint inexistente) ou 401 (security).
        // Nunca 200 com métricas.
        int prometheus = mockMvc.perform(get("/actuator/prometheus"))
                .andReturn()
                .getResponse()
                .getStatus();
        int metrics = mockMvc.perform(get("/actuator/metrics"))
                .andReturn()
                .getResponse()
                .getStatus();
        int env =
                mockMvc.perform(get("/actuator/env")).andReturn().getResponse().getStatus();
        assertThat(prometheus).isIn(401, 403, 404);
        assertThat(metrics).isIn(401, 403, 404);
        assertThat(env).isIn(401, 403, 404);
    }

    @Test
    void semEnvsDoGrafanaNaoHaRegistryOtlp() {
        assertThat(context.getBeansOfType(OtlpMeterRegistry.class)).isEmpty();
    }

    @Test
    void semEnvsDoGrafanaNaoHaExportadorDeTraceOuLog() {
        // Nem o nosso tail sampling/Loki, nem o exportador automático
        // do Boot (localhost:4318) podem existir sem as envs. O único
        // SpanProcessor tolerado é o batch vazio que o Boot cria como
        // bean, fora do provider (ver TracingConfig).
        assertThat(context.getBeansOfType(io.opentelemetry.sdk.trace.SpanProcessor.class)
                        .values())
                .allMatch(p -> p instanceof io.opentelemetry.sdk.trace.export.BatchSpanProcessor);
        assertThat(context.getBeansOfType(io.opentelemetry.sdk.trace.export.SpanExporter.class))
                .isEmpty();
        assertThat(context.getBeansOfType(io.opentelemetry.sdk.logs.LogRecordProcessor.class)
                        .values())
                .allMatch(p -> p instanceof io.opentelemetry.sdk.logs.export.BatchLogRecordProcessor);
        assertThat(context.getBeansOfType(io.opentelemetry.sdk.logs.export.LogRecordExporter.class))
                .isEmpty();
    }

    @Test
    void logDeRequestEstruturadoComTemplateStatusETraceId(CapturedOutput output) throws Exception {
        mockMvc.perform(get("/posts/987654")).andExpect(status().isNotFound());

        var requestLines = output.getOut()
                .lines()
                .filter(line -> line.contains("http_request"))
                .toList();
        assertThat(requestLines).isNotEmpty();
        // JSON (ECS) com template da rota, status e traceId; a URL
        // crua com o id nunca aparece na linha de request.
        assertThat(requestLines).anySatisfy(line -> {
            assertThat(line).startsWith("{");
            assertThat(line.replace("\\/", "/")).contains("/posts/{id}");
            assertThat(line).contains("404");
            assertThat(line.toLowerCase()).contains("trace");
        });
        assertThat(requestLines).noneMatch(line -> line.contains("987654"));
    }

    @Test
    void redUsaTemplateDaRotaENaoUrlCrua() throws Exception {
        mockMvc.perform(get("/posts/987654")).andExpect(status().isNotFound());
        var uris = meters.find("http.server.requests").timers().stream()
                .map(t -> t.getId().getTag("uri"))
                .toList();
        assertThat(uris).contains("/posts/{id}");
        assertThat(uris).doesNotContain("/posts/987654");
        // Nenhuma métrica customizada carrega label proibida.
        meters.getMeters().forEach(meter -> meter.getId().getTags().forEach(tag -> assertThat(
                        tag.getKey().toLowerCase())
                .isNotIn("userid", "user_id", "postid", "post_id", "username", "email", "ip", "url", "token")));
    }

    @Test
    void metricasCustomizadasRegistradas() {
        assertThat(meters.find("myportfy.business.events").counters()).isNotEmpty();
        assertThat(meters.find("myportfy.auth.logins").counters()).isNotEmpty();
        assertThat(meters.find("myportfy.cache.requests").functionCounters()).hasSize(3);
        assertThat(meters.find("myportfy.cache.enabled").gauge()).isNotNull();
        assertThat(meters.find("jvm.memory.used").gauges()).isNotEmpty();
        assertThat(meters.find("hikaricp.connections.active").gauges()).isNotEmpty();
    }
}
