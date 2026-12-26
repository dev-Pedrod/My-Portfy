package com.myportfy.platform.infrastructure.observability;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.sdk.trace.ReadableSpan;
import io.opentelemetry.sdk.trace.data.SpanData;

/** SpanData reapresentado como ReadableSpan para reexportação. */
record SpanDataReadableSpan(SpanData data) implements ReadableSpan {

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
    public io.opentelemetry.sdk.common.InstrumentationLibraryInfo getInstrumentationLibraryInfo() {
        return data.getInstrumentationLibraryInfo();
    }

    @Override
    public io.opentelemetry.sdk.common.InstrumentationScopeInfo getInstrumentationScopeInfo() {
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
