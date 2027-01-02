package com.myportfy.platform.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.servlet.HandlerMapping;

/**
 * Log de request: campos fechados, rota pelo template (nunca URL
 * crua) e nenhuma chave com dado pessoal/SQL. Health check fora.
 */
class StructuredRequestLoggerTest {

    private static final Set<String> FORBIDDEN_KEYS = Set.of(
            "userid",
            "user_id",
            "postid",
            "post_id",
            "commentid",
            "comment_id",
            "username",
            "email",
            "ip",
            "url",
            "path",
            "token",
            "sql",
            "query",
            "authorization",
            "cookie",
            "body");

    @Test
    void camposFechadosSemDadoPessoal() {
        Map<String, Object> fields = StructuredRequestLogger.fields(
                "GET", "/posts/{id}", 200, 42, "0123456789abcdef0123456789abcdef", "0123456789abcdef");

        assertThat(fields.keySet())
                .containsExactly("event", "method", "route", "status", "duration_ms", "trace_id", "span_id");
        assertThat(fields.keySet()).noneMatch(FORBIDDEN_KEYS::contains);
        assertThat(fields)
                .containsEntry("event", "http_request")
                .containsEntry("method", "GET")
                .containsEntry("route", "/posts/{id}")
                .containsEntry("status", 200)
                .containsEntry("duration_ms", 42L);
    }

    @Test
    void rotaAusenteViraUnmatchedENuncaUrlCrua() {
        assertThat(StructuredRequestLogger.fields("GET", null, 401, 3, null, null))
                .containsEntry("route", "unmatched")
                .doesNotContainKeys("trace_id", "span_id");
        assertThat(StructuredRequestLogger.fields("GET", " ", 404, 3, "", "")).containsEntry("route", "unmatched");
    }

    @Test
    @SuppressWarnings("unchecked")
    void filtroLogaTemplateDaRotaStatusEDuracao() throws Exception {
        StructuredRequestLogger logger = mock(StructuredRequestLogger.class);
        ObjectProvider<io.micrometer.tracing.Tracer> tracer = mock(ObjectProvider.class);
        when(tracer.getIfAvailable()).thenReturn(io.micrometer.tracing.Tracer.NOOP);
        RequestLoggingFilter filter = new RequestLoggingFilter(logger, tracer);

        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        FilterChain chain = mock(FilterChain.class);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn("/posts/987654");
        when(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE))
                .thenReturn("/posts/{id}");
        when(response.getStatus()).thenReturn(404);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verify(logger).logRequest(eq("GET"), eq("/posts/{id}"), eq(404), anyLong(), isNull(), isNull());
    }

    @Test
    @SuppressWarnings("unchecked")
    void healthCheckNaoGeraLogDeRequest() {
        StructuredRequestLogger logger = mock(StructuredRequestLogger.class);
        ObjectProvider<io.micrometer.tracing.Tracer> tracer = mock(ObjectProvider.class);
        RequestLoggingFilter filter = new RequestLoggingFilter(logger, tracer);
        HttpServletRequest request = mock(HttpServletRequest.class);

        when(request.getRequestURI()).thenReturn("/actuator/health");
        assertThat(filter.shouldNotFilter(request)).isTrue();
        when(request.getRequestURI()).thenReturn("/health");
        assertThat(filter.shouldNotFilter(request)).isTrue();
        when(request.getRequestURI()).thenReturn("/posts");
        assertThat(filter.shouldNotFilter(request)).isFalse();
    }

    @Test
    void statusEDuracaoSaoNumericosParaConsulta() {
        Map<String, Object> fields = StructuredRequestLogger.fields("POST", "/login", 500, 1500, "abc", "def");
        assertThat(fields.get("status")).isInstanceOf(Integer.class);
        assertThat(fields.get("duration_ms")).isInstanceOf(Long.class);
    }
}
