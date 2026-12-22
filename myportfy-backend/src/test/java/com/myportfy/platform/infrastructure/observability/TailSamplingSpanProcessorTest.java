package com.myportfy.platform.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;

import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.SpanKind;
import io.opentelemetry.api.trace.StatusCode;
import io.opentelemetry.api.trace.Tracer;
import io.opentelemetry.context.Context;
import io.opentelemetry.sdk.trace.ReadWriteSpan;
import io.opentelemetry.sdk.trace.ReadableSpan;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import io.opentelemetry.sdk.trace.SpanProcessor;
import io.opentelemetry.sdk.trace.data.SpanData;
import io.opentelemetry.sdk.trace.samplers.Sampler;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Tail sampling: erro e lentidão sempre exportam o trace inteiro;
 * tráfego normal só na fração base. Buffer com teto de traces.
 */
class TailSamplingSpanProcessorTest {

    /** Coletor no lugar do batch/exportador OTLP. */
    private static final class CollectingProcessor implements SpanProcessor {
        private final List<SpanData> exported = new ArrayList<>();

        @Override
        public void onStart(Context parentContext, ReadWriteSpan span) {}

        @Override
        public boolean isStartRequired() {
            return false;
        }

        @Override
        public void onEnd(ReadableSpan span) {
            exported.add(span.toSpanData());
        }

        @Override
        public boolean isEndRequired() {
            return true;
        }
    }

    private record Harness(
            Tracer tracer,
            CollectingProcessor collector,
            TailSamplingSpanProcessor processor,
            SdkTracerProvider provider) {}

    private Harness harness(double ratio) {
        CollectingProcessor collector = new CollectingProcessor();
        TailSamplingSpanProcessor processor = new TailSamplingSpanProcessor(collector, ratio, Duration.ofSeconds(1));
        SdkTracerProvider provider = SdkTracerProvider.builder()
                .setSampler(Sampler.alwaysOn())
                .addSpanProcessor(processor)
                .build();
        return new Harness(provider.get("test"), collector, processor, provider);
    }

    @Test
    void traceNormalRapidoForaDaFracaoBaseEDescartado() {
        Harness h = harness(0.0);
        Span root = h.tracer()
                .spanBuilder("GET /posts")
                .setSpanKind(SpanKind.SERVER)
                .startSpan();
        Span child = h.tracer()
                .spanBuilder("cache get")
                .setParent(Context.current().with(root))
                .startSpan();
        child.end();
        root.end();
        h.provider().shutdown();

        assertThat(h.collector().exported).isEmpty();
        assertThat(h.processor().bufferedTraces()).isZero();
    }

    @Test
    void erroNoFilhoExportaTraceInteiro() {
        Harness h = harness(0.0);
        Span root = h.tracer()
                .spanBuilder("POST /posts")
                .setSpanKind(SpanKind.SERVER)
                .startSpan();
        Span child = h.tracer()
                .spanBuilder("provider image_upload")
                .setParent(Context.current().with(root))
                .startSpan();
        child.setStatus(StatusCode.ERROR);
        child.end();
        root.end();
        h.provider().shutdown();

        assertThat(h.collector().exported).hasSize(2);
        assertThat(h.collector().exported)
                .extracting(SpanData::getName)
                .containsExactlyInAnyOrder("POST /posts", "provider image_upload");
        assertThat(h.collector().exported)
                .extracting(SpanData::getTraceId)
                .containsOnly(root.getSpanContext().getTraceId());
    }

    @Test
    void http500ExportaMesmoSemStatusDeErro() {
        Harness h = harness(0.0);
        Span root = h.tracer()
                .spanBuilder("GET /posts")
                .setSpanKind(SpanKind.SERVER)
                .startSpan();
        root.setAttribute("http.response.status_code", 500L);
        root.end();
        h.provider().shutdown();

        assertThat(h.collector().exported).hasSize(1);
    }

    @Test
    void requestLentaExportaMesmoSemErro() {
        Harness h = harness(0.0);
        Instant start = Instant.now();
        Span root = h.tracer()
                .spanBuilder("GET /posts")
                .setSpanKind(SpanKind.SERVER)
                .setStartTimestamp(start)
                .startSpan();
        root.end(start.plusSeconds(2));
        h.provider().shutdown();

        assertThat(h.collector().exported).hasSize(1);
    }

    @Test
    void fracaoBaseUmExportaTraceNormal() {
        Harness h = harness(1.0);
        Span root = h.tracer()
                .spanBuilder("GET /posts")
                .setSpanKind(SpanKind.SERVER)
                .startSpan();
        root.end();
        h.provider().shutdown();

        assertThat(h.collector().exported).hasSize(1);
    }

    @Test
    void decisaoBaseRespeitaFracaoConfigurada() {
        TailSamplingSpanProcessor processor =
                new TailSamplingSpanProcessor(new CollectingProcessor(), 0.10, Duration.ofSeconds(1));
        int kept = 0;
        int total = 10_000;
        for (int i = 0; i < total; i++) {
            // traceIds pseudoaleatórios determinísticos (hash multiplicativo).
            long bucket = (i * 2654435761L) & 0xFFFF_FFFFL;
            String traceId = "%08x%024x".formatted(bucket, i);
            if (processor.shouldKeep(traceId, false, false)) {
                kept++;
            }
        }
        assertThat(kept).isBetween(800, 1_200);
        // Erro/lenta furam a fração sempre.
        assertThat(processor.shouldKeep("ffffffffffffffffffffffffffffffff", true, false))
                .isTrue();
        assertThat(processor.shouldKeep("ffffffffffffffffffffffffffffffff", false, true))
                .isTrue();
    }

    @Test
    void bufferTemTetoDeTraces() {
        CollectingProcessor collector = new CollectingProcessor();
        TailSamplingSpanProcessor processor =
                new TailSamplingSpanProcessor(collector, 0.0, Duration.ofSeconds(1), 2, 64);
        SdkTracerProvider provider = SdkTracerProvider.builder()
                .setSampler(Sampler.alwaysOn())
                .addSpanProcessor(processor)
                .build();
        Tracer tracer = provider.get("test");
        // Filhos cuja raiz nunca encerra: o buffer não pode crescer sem teto.
        for (int i = 0; i < 5; i++) {
            Span root = tracer.spanBuilder("root-" + i).startSpan();
            Span child = tracer.spanBuilder("child-" + i)
                    .setParent(Context.current().with(root))
                    .startSpan();
            child.end();
        }
        assertThat(processor.bufferedTraces()).isLessThanOrEqualTo(2);
        provider.shutdown();
    }
}
