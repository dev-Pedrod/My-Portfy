package com.myportfy.shared.infrastructure.observability;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.trace.StatusCode;
import io.opentelemetry.context.Context;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.trace.ReadWriteSpan;
import io.opentelemetry.sdk.trace.ReadableSpan;
import io.opentelemetry.sdk.trace.SpanProcessor;
import io.opentelemetry.sdk.trace.data.SpanData;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tail sampling em processo, com memória limitada: o sampler registra
 * todos os spans (só quando a exportação está ligada), este
 * processador guarda os spans de cada trace até o span raiz terminar
 * e só então decide exportar o trace inteiro ou descartá-lo:
 *
 * <ul>
 *   <li>erro (status ERROR, HTTP 5xx ou evento de exceção): sempre;</li>
 *   <li>span com duração &gt;= limiar de lentidão: sempre;</li>
 *   <li>restante: fração base determinística pelo traceId
 *       (padrão 10%), para o trace inteiro cair ou ficar junto.</li>
 * </ul>
 *
 * <p>Sem coletor externo (Render free) o tail sampling de verdade
 * seria um serviço a mais para hospedar; aqui o custo é um buffer
 * limitado — no máximo {@value #DEFAULT_MAX_TRACES} traces e
 * {@value #DEFAULT_MAX_SPANS_PER_TRACE} spans por trace, com descarte
 * do mais antigo ao estourar. A exportação em si continua assíncrona
 * no {@code BatchSpanProcessor} delegado: nada aqui bloqueia a
 * thread da request além de copiar o span encerrado.
 */
class TailSamplingSpanProcessor implements SpanProcessor {

    static final int DEFAULT_MAX_TRACES = 256;
    static final int DEFAULT_MAX_SPANS_PER_TRACE = 64;
    /** Trace sem raiz encerrada há mais que isso é decidido na varredura. */
    static final Duration STALE_AFTER = Duration.ofSeconds(60);

    private static final AttributeKey<Long> HTTP_STATUS_CODE =
            AttributeKey.longKey("http.response.status_code");
    private static final AttributeKey<String> HTTP_STATUS_CODE_TEXT =
            AttributeKey.stringKey("http.response.status_code");

    private final SpanProcessor delegate;
    private final double baseRatio;
    private final long slowThresholdNanos;
    private final int maxTraces;
    private final int maxSpansPerTrace;

    /** Ordem de inserção = mais antigo primeiro, para o descarte. */
    private final Map<String, BufferedTrace> buffered = new LinkedHashMap<>();

    TailSamplingSpanProcessor(SpanProcessor delegate, double baseRatio, Duration slowThreshold) {
        this(delegate, baseRatio, slowThreshold, DEFAULT_MAX_TRACES, DEFAULT_MAX_SPANS_PER_TRACE);
    }

    TailSamplingSpanProcessor(SpanProcessor delegate, double baseRatio, Duration slowThreshold,
                              int maxTraces, int maxSpansPerTrace) {
        this.delegate = delegate;
        this.baseRatio = Math.max(0.0, Math.min(1.0, baseRatio));
        this.slowThresholdNanos = slowThreshold.toNanos();
        this.maxTraces = maxTraces;
        this.maxSpansPerTrace = maxSpansPerTrace;
    }

    @Override
    public void onStart(Context parentContext, ReadWriteSpan span) {
        // Nada a guardar no início: a decisão usa o span encerrado.
    }

    @Override
    public boolean isStartRequired() {
        return false;
    }

    @Override
    public void onEnd(ReadableSpan span) {
        SpanData data = span.toSpanData();
        List<SpanData> toExport = new ArrayList<>();
        synchronized (buffered) {
            sweepStale(toExport);
            BufferedTrace trace = buffered.computeIfAbsent(
                    data.getTraceId(), id -> new BufferedTrace(System.nanoTime()));
            trace.absorb(data, slowThresholdNanos);
            if (trace.spans.size() < maxSpansPerTrace) {
                trace.spans.add(data);
            }
            if (isRoot(data)) {
                buffered.remove(data.getTraceId());
                if (shouldKeep(data.getTraceId(), trace.hasError, trace.hasSlow)) {
                    toExport.addAll(trace.spans);
                }
            }
            evictOverflow(toExport);
        }
        export(toExport);
    }

    @Override
    public boolean isEndRequired() {
        return true;
    }

    @Override
    public CompletableResultCode forceFlush() {
        List<SpanData> toExport = new ArrayList<>();
        synchronized (buffered) {
            Iterator<Map.Entry<String, BufferedTrace>> it = buffered.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<String, BufferedTrace> entry = it.next();
                if (shouldKeep(entry.getKey(), entry.getValue().hasError,
                        entry.getValue().hasSlow)) {
                    toExport.addAll(entry.getValue().spans);
                }
                it.remove();
            }
        }
        export(toExport);
        return delegate.forceFlush();
    }

    @Override
    public CompletableResultCode shutdown() {
        forceFlush();
        return delegate.shutdown();
    }

    /** Raiz local: sem pai ou com pai remoto (trace vindo de fora). */
    private static boolean isRoot(SpanData data) {
        return !data.getParentSpanContext().isValid()
                || data.getParentSpanContext().isRemote();
    }

    /**
     * Decisão do trace inteiro. A fração base usa os primeiros 32
     * bits do traceId (aleatórios por construção), então todos os
     * spans do mesmo trace têm a mesma decisão e a proporção tende à
     * fração configurada sem guardar estado.
     */
    boolean shouldKeep(String traceId, boolean hasError, boolean hasSlow) {
        if (hasError || hasSlow) {
            return true;
        }
        if (baseRatio <= 0.0) {
            return false;
        }
        if (baseRatio >= 1.0) {
            return true;
        }
        long bucket = Long.parseUnsignedLong(traceId.substring(0, 8), 16);
        return bucket < baseRatio * 0x1_0000_0000L;
    }

    /** Traces cuja raiz nunca encerrou (span assíncrono órfão etc.). */
    private void sweepStale(List<SpanData> toExport) {
        long now = System.nanoTime();
        Iterator<Map.Entry<String, BufferedTrace>> it = buffered.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, BufferedTrace> entry = it.next();
            if (now - entry.getValue().firstSeenNanos < STALE_AFTER.toNanos()) {
                break; // ordem de inserção: os seguintes são mais novos
            }
            if (shouldKeep(entry.getKey(), entry.getValue().hasError,
                    entry.getValue().hasSlow)) {
                toExport.addAll(entry.getValue().spans);
            }
            it.remove();
        }
    }

    /** Teto de memória: descarta (decidindo) os traces mais antigos. */
    private void evictOverflow(List<SpanData> toExport) {
        Iterator<Map.Entry<String, BufferedTrace>> it = buffered.entrySet().iterator();
        while (buffered.size() > maxTraces && it.hasNext()) {
            Map.Entry<String, BufferedTrace> entry = it.next();
            if (shouldKeep(entry.getKey(), entry.getValue().hasError,
                    entry.getValue().hasSlow)) {
                toExport.addAll(entry.getValue().spans);
            }
            it.remove();
        }
    }

    /**
     * Entrega ao batch assíncrono. O {@code BatchSpanProcessor} só
     * aceita {@link ReadableSpan}; o {@link SpanData} já copiado é
     * embrulhado sem custo de rede na thread chamadora.
     */
    private void export(List<SpanData> spans) {
        for (SpanData span : spans) {
            delegate.onEnd(new SpanDataReadableSpan(span));
        }
    }

    /** Visível para teste: quantos traces estão aguardando decisão. */
    int bufferedTraces() {
        synchronized (buffered) {
            return buffered.size();
        }
    }

    /** Adapta o {@link SpanData} já copiado para o batch delegado. */
    private record SpanDataReadableSpan(SpanData data) implements ReadableSpan {

        @Override
        public io.opentelemetry.api.trace.SpanContext getSpanContext() {
            return data.getSpanContext();
        }

        @Override
        public io.opentelemetry.api.trace.SpanContext getParentSpanContext() {
            return data.getParentSpanContext();
        }

        @Override
        public String getName() {
            return data.getName();
        }

        @Override
        public SpanData toSpanData() {
            return data;
        }

        @Override
        public io.opentelemetry.sdk.common.InstrumentationLibraryInfo
                getInstrumentationLibraryInfo() {
            return data.getInstrumentationLibraryInfo();
        }

        @Override
        public io.opentelemetry.sdk.common.InstrumentationScopeInfo
                getInstrumentationScopeInfo() {
            return data.getInstrumentationScopeInfo();
        }

        @Override
        public boolean hasEnded() {
            return data.hasEnded();
        }

        @Override
        public long getLatencyNanos() {
            return data.getEndEpochNanos() - data.getStartEpochNanos();
        }

        @Override
        public io.opentelemetry.api.trace.SpanKind getKind() {
            return data.getKind();
        }

        @Override
        public <T> T getAttribute(AttributeKey<T> key) {
            return data.getAttributes().get(key);
        }

        @Override
        public io.opentelemetry.api.common.Attributes getAttributes() {
            return data.getAttributes();
        }
    }

    private static final class BufferedTrace {
        private final long firstSeenNanos;
        private final List<SpanData> spans = new ArrayList<>();
        private boolean hasError;
        private boolean hasSlow;

        private BufferedTrace(long firstSeenNanos) {
            this.firstSeenNanos = firstSeenNanos;
        }

        private void absorb(SpanData data, long slowThresholdNanos) {
            if (data.getStatus().getStatusCode() == StatusCode.ERROR
                    || httpStatus(data) >= 500
                    || data.getEvents().stream()
                            .anyMatch(event -> "exception".equals(event.getName()))) {
                hasError = true;
            }
            if (data.getEndEpochNanos() - data.getStartEpochNanos() >= slowThresholdNanos) {
                hasSlow = true;
            }
        }

        private static long httpStatus(SpanData data) {
            Long numeric = data.getAttributes().get(HTTP_STATUS_CODE);
            if (numeric != null) {
                return numeric;
            }
            String text = data.getAttributes().get(HTTP_STATUS_CODE_TEXT);
            if (text == null) {
                return 0;
            }
            try {
                return Long.parseLong(text);
            } catch (NumberFormatException e) {
                return 0;
            }
        }
    }
}
