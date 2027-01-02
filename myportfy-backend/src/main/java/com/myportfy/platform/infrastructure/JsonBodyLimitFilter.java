package com.myportfy.platform.infrastructure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Teto do corpo JSON: payload acima de 1 MB é recusado com 413
 * antes de desserializar, para corpo gigante não consumir memória
 * do servidor (512 MB no plano atual). A #1094 apertou o teto
 * para 1 MB, colado na necessidade real do produto — o maior
 * corpo legítimo está muito abaixo disso (conteúdo de post tem
 * teto de 12.000 caracteres no fio e os lotes, de 50 itens) —,
 * fechando o último vetor de exaustão que faltava. Uploads
 * multipart têm teto próprio por endpoint e não passam por aqui.
 *
 * <p>Com {@code Content-Length} declarado, a recusa é pelo header.
 * Sem ele (corpo chunked, em que {@code getContentLengthLong()}
 * devolve −1), o corpo é lido com o mesmo teto antes de seguir —
 * antes esse caminho passava direto para a desserialização (#749).
 * Com {@code Content-Length} presente e dentro do teto, o contêiner
 * já enquadra o corpo no tamanho declarado: nada a conferir.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class JsonBodyLimitFilter extends OncePerRequestFilter {

    static final long MAX_JSON_BYTES = 1L * 1024 * 1024;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String contentType = request.getContentType();
        boolean json = contentType != null && contentType.toLowerCase().startsWith(MediaType.APPLICATION_JSON_VALUE);
        if (!json) {
            chain.doFilter(request, response);
            return;
        }
        long declared = request.getContentLengthLong();
        if (declared > MAX_JSON_BYTES) {
            writePayloadTooLarge(request, response);
            return;
        }
        if (declared < 0) {
            byte[] body = request.getInputStream().readNBytes((int) MAX_JSON_BYTES + 1);
            if (body.length > MAX_JSON_BYTES) {
                writePayloadTooLarge(request, response);
                return;
            }
            chain.doFilter(new BufferedBodyRequest(request, body), response);
            return;
        }
        chain.doFilter(request, response);
    }

    private void writePayloadTooLarge(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setStatus(HttpStatus.PAYLOAD_TOO_LARGE.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter()
                .write("{\"timeStamp\":\"" + LocalDateTime.now()
                        + "\",\"status\":\"PAYLOAD_TOO_LARGE\""
                        + ",\"statusCode\":413"
                        + ",\"code\":\"PAYLOAD_TOO_LARGE\""
                        + ",\"message\":\"O corpo da requisição excede"
                        + " o tamanho máximo permitido.\""
                        + ",\"path\":\"" + request.getRequestURI()
                        + "\"}");
    }

    /** Request cujo corpo já foi lido com teto: relê dos bytes em memória. */
    private static final class BufferedBodyRequest extends HttpServletRequestWrapper {

        private final byte[] body;

        private BufferedBodyRequest(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public int getContentLength() {
            return body.length;
        }

        @Override
        public long getContentLengthLong() {
            return body.length;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream bytes = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override
                public boolean isFinished() {
                    return bytes.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                    // Leitura assíncrona não é usada nesta pilha; o corpo
                    // está em memória e a leitura é síncrona.
                }

                @Override
                public int read() {
                    return bytes.read();
                }

                @Override
                public int read(byte[] b, int off, int len) {
                    return bytes.read(b, off, len);
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            String encoding = getCharacterEncoding();
            Charset charset = encoding != null ? Charset.forName(encoding) : StandardCharsets.UTF_8;
            return new BufferedReader(new InputStreamReader(getInputStream(), charset));
        }
    }
}
