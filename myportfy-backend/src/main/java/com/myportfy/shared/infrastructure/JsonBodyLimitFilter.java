package com.myportfy.shared.infrastructure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

/**
 * Teto do corpo JSON: payload acima de 2 MB é recusado com 413
 * antes de desserializar, para corpo gigante não consumir memória
 * do servidor (512 MB no plano atual). Uploads multipart têm teto
 * próprio por endpoint e não passam por aqui.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class JsonBodyLimitFilter extends OncePerRequestFilter {

    static final long MAX_JSON_BYTES = 2L * 1024 * 1024;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain)
            throws ServletException, IOException {
        String contentType = request.getContentType();
        boolean json = contentType != null
                && contentType.toLowerCase()
                        .startsWith(MediaType.APPLICATION_JSON_VALUE);
        if (json && request.getContentLengthLong() > MAX_JSON_BYTES) {
            response.setStatus(HttpStatus.PAYLOAD_TOO_LARGE.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write(
                    "{\"timeStamp\":\"" + LocalDateTime.now()
                            + "\",\"status\":\"PAYLOAD_TOO_LARGE\""
                            + ",\"statusCode\":413"
                            + ",\"code\":\"PAYLOAD_TOO_LARGE\""
                            + ",\"message\":\"O corpo da requisição excede"
                            + " o tamanho máximo permitido.\""
                            + ",\"path\":\"" + request.getRequestURI()
                            + "\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
