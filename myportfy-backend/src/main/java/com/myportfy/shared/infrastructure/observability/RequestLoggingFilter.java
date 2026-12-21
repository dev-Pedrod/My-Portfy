package com.myportfy.shared.infrastructure.observability;

import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Uma linha estruturada por request (ver
 * {@link StructuredRequestLogger}), registrada logo depois do filtro
 * de observation do Spring MVC: nesse ponto o span da request já
 * existe (traceId no MDC) e, ao final da cadeia, o template da rota
 * já foi resolvido pelo DispatcherServlet.
 *
 * <p>Health checks ficam fora — são o ruído do Render/monitoramento,
 * não tráfego de usuário, e inflariam o Loki sem diagnóstico novo.
 */
class RequestLoggingFilter extends OncePerRequestFilter {

    private static final Set<String> SKIPPED_PATHS =
            Set.of("/health", "/actuator/health", "/actuator/info");

    private final StructuredRequestLogger requestLogger;
    private final ObjectProvider<Tracer> tracer;

    RequestLoggingFilter(StructuredRequestLogger requestLogger,
                         ObjectProvider<Tracer> tracer) {
        this.requestLogger = requestLogger;
        this.tracer = tracer;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return SKIPPED_PATHS.contains(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        long startNanos = System.nanoTime();
        Throwable failure = null;
        try {
            chain.doFilter(request, response);
        } catch (ServletException | IOException | RuntimeException e) {
            failure = e;
            throw e;
        } finally {
            int status = response.getStatus();
            if (failure != null && status < 400) {
                // Exceção que escapou do handler global vira 500 no
                // container; o log registra o desfecho real.
                status = 500;
            }
            long durationMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos);
            Object pattern = request.getAttribute(
                    HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
            requestLogger.logRequest(request.getMethod(),
                    pattern instanceof String route ? route : null,
                    status, durationMs, traceId(), spanId());
        }
    }

    private String traceId() {
        String fromMdc = MDC.get("traceId");
        if (present(fromMdc)) {
            return fromMdc;
        }
        Span span = currentSpan();
        String traceId = span != null ? span.context().traceId() : null;
        return present(traceId) ? traceId : null;
    }

    private String spanId() {
        String fromMdc = MDC.get("spanId");
        if (present(fromMdc)) {
            return fromMdc;
        }
        Span span = currentSpan();
        String spanId = span != null ? span.context().spanId() : null;
        return present(spanId) ? spanId : null;
    }

    /** Id zerado é o span noop (sem tracing): conta como ausente. */
    private static boolean present(String id) {
        return id != null && !id.isBlank() && id.chars().anyMatch(c -> c != '0');
    }

    private Span currentSpan() {
        Tracer current = tracer.getIfAvailable();
        return current != null ? current.currentSpan() : null;
    }
}
