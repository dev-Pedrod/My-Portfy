package com.myportfy.platform.infrastructure.observability;

import io.opentelemetry.api.trace.StatusCode;
import io.opentelemetry.sdk.trace.data.SpanData;
import java.util.ArrayList;
import java.util.List;

/** Trace em buffer aguardando a decisão de amostragem. */
final class BufferedTrace {
    long firstSeenNanos;
    List<SpanData> spans = new ArrayList<>();
    boolean hasError;
    boolean hasSlow;

    BufferedTrace(long firstSeenNanos) {
        this.firstSeenNanos = firstSeenNanos;
    }

    void absorb(SpanData data, long slowThresholdNanos) {
        if (data.getStatus().getStatusCode() == StatusCode.ERROR
                || httpStatus(data) >= 500
                || data.getEvents().stream().anyMatch(event -> "exception".equals(event.getName()))) {
            hasError = true;
        }
        if (data.getEndEpochNanos() - data.getStartEpochNanos() >= slowThresholdNanos) {
            hasSlow = true;
        }
    }

    private static long httpStatus(SpanData data) {
        Long numeric =
                data.getAttributes().get(io.opentelemetry.api.common.AttributeKey.longKey("http.response.status_code"));
        if (numeric != null) {
            return numeric;
        }
        String text = data.getAttributes()
                .get(io.opentelemetry.api.common.AttributeKey.stringKey("http.response.status_code"));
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
