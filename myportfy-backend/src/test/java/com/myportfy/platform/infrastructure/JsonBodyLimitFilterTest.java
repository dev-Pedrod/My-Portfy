package com.myportfy.platform.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/**
 * Regressão da #749: o teto do corpo JSON valia só com
 * Content-Length declarado; corpo chunked (sem o header, length −1)
 * passava direto para a desserialização. A #1094 baixou o teto
 * para 1 MB, muito acima do maior corpo legítimo do produto.
 */
class JsonBodyLimitFilterTest {

    private final JsonBodyLimitFilter filter = new JsonBodyLimitFilter();

    @Test
    void tetoDoCorpoJsonEhUmMegabyte() {
        // #1094: o valor do teto é decisão registrada — subir o
        // teto é ato deliberado, não ajuste silencioso.
        assertThat(JsonBodyLimitFilter.MAX_JSON_BYTES).isEqualTo(1024L * 1024);
    }

    private static MockHttpServletRequest jsonRequest(byte[] body) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/users");
        request.setContentType(MediaType.APPLICATION_JSON_VALUE);
        request.setContent(body);
        return request;
    }

    /** Simula o chunked: mesmo corpo, mas getContentLengthLong() = −1. */
    private static HttpServletRequest chunked(HttpServletRequest request) {
        return new HttpServletRequestWrapper(request) {
            @Override
            public int getContentLength() {
                return -1;
            }

            @Override
            public long getContentLengthLong() {
                return -1;
            }
        };
    }

    private static FilterChain capturing(AtomicReference<ServletRequest> seen) {
        return (req, res) -> seen.set(req);
    }

    @Test
    void corpoChunkedAcimaDoTetoEhRecusadoCom413() throws Exception {
        byte[] body = new byte[(int) JsonBodyLimitFilter.MAX_JSON_BYTES + 1];
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<ServletRequest> seen = new AtomicReference<>();

        filter.doFilter(chunked(jsonRequest(body)), response, capturing(seen));

        assertThat(response.getStatus()).isEqualTo(413);
        assertThat(response.getContentAsString()).contains("PAYLOAD_TOO_LARGE");
        assertThat(seen.get()).isNull();
    }

    @Test
    void corpoChunkedDentroDoTetoSegueComOCorpoIntacto() throws Exception {
        byte[] body = "{\"username\":\"alguem\"}".getBytes(StandardCharsets.UTF_8);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<ServletRequest> seen = new AtomicReference<>();

        filter.doFilter(chunked(jsonRequest(body)), response, capturing(seen));

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(seen.get()).isNotNull();
        byte[] read = ((HttpServletRequest) seen.get()).getInputStream().readAllBytes();
        assertThat(read).isEqualTo(body);
        assertThat(((HttpServletRequest) seen.get()).getContentLengthLong()).isEqualTo(body.length);
    }

    @Test
    void contentLengthDeclaradoAcimaDoTetoSegueRecusado() throws Exception {
        byte[] body = new byte[(int) JsonBodyLimitFilter.MAX_JSON_BYTES + 1];
        MockHttpServletRequest request = jsonRequest(body);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<ServletRequest> seen = new AtomicReference<>();

        filter.doFilter(request, response, capturing(seen));

        assertThat(response.getStatus()).isEqualTo(413);
        assertThat(seen.get()).isNull();
    }

    @Test
    void contentLengthDeclaradoDentroDoTetoPassaSemReembrulhar() throws Exception {
        MockHttpServletRequest request = jsonRequest("{}".getBytes(StandardCharsets.UTF_8));
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<ServletRequest> seen = new AtomicReference<>();

        filter.doFilter(request, response, capturing(seen));

        assertThat(seen.get()).isSameAs(request);
    }

    @Test
    void corpoNaoJsonNaoEhLimitadoPorEsteFiltro() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/posts/1/images");
        request.setContentType(MediaType.MULTIPART_FORM_DATA_VALUE);
        request.setContent(new byte[(int) JsonBodyLimitFilter.MAX_JSON_BYTES + 1]);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<ServletRequest> seen = new AtomicReference<>();

        filter.doFilter(chunked(request), response, capturing(seen));

        assertThat(seen.get()).isNotNull();
        assertThat(response.getStatus()).isEqualTo(200);
    }
}
