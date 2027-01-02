package com.myportfy.platform.infrastructure.cache;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;

/** Timers e spans das operações de cache. */
final class CacheTracing {

    private CacheTracing() {}

    static Timer operationTimer(MeterRegistry meters, String operation) {
        return Timer.builder("myportfy.cache.operation")
                .description("Latência das operações no cache distribuído")
                .tag("operation", operation)
                .register(meters);
    }

    static Span startSpan(Tracer tracer, String operation) {
        return tracer.nextSpan()
                .name("cache " + operation)
                .tag("cache.operation", operation)
                .start();
    }
}
