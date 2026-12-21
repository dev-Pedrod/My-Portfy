package com.myportfy.identity.infrastructure.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.shared.infrastructure.config.EdgeProxyProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Set;

/**
 * Rejeita acesso direto à origem (Render) quando o segredo de borda
 * está configurado, para o {@code X-Forwarded-For} só ser confiável
 * na topologia real (navegador → Netlify → Render, 2 proxies).
 * Direto no Render há só 1 proxy e o cliente forjaria o penúltimo
 * salto da cadeia, trocando o IP do rate limit à vontade.
 *
 * <p>A Netlify não interpola env em header literal de redirect (o
 * valor teria que ir no {@code netlify.toml}, vazando o segredo no
 * repositório); o mecanismo suportado é o <em>signed proxy</em>:
 * {@code signed = "EDGE_PROXY_SECRET"} no redirect faz a Netlify
 * enviar o header {@code x-nf-sign}, um JWS HS256 assinado com o
 * segredo guardado nas envs do site (escopo Runtime). Aqui a
 * assinatura é conferida em tempo constante
 * ({@link MessageDigest#isEqual}) e o payload precisa ter
 * {@code iss=netlify} e {@code exp} no futuro, o que também limita
 * replay de um header capturado.</p>
 *
 * <p>Rollout seguro: sem {@code EDGE_PROXY_SECRET} no backend o
 * filtro é transparente (comportamento atual), então o deploy deste
 * código não derruba o site. A ativação é operacional e está em
 * {@code docs/edge-proxy.md}: primeiro a Netlify passa a assinar,
 * só depois o segredo entra no Render. O health check da plataforma
 * ({@code GET /health} e {@code /actuator/health}) é isento porque
 * o Render chama a origem direto, sem passar pela Netlify.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@Slf4j
public class EdgeProxyFilter extends OncePerRequestFilter {

    static final String SIGNATURE_HEADER = "x-nf-sign";

    private static final Set<String> HEALTH_PATHS =
            Set.of("/health", "/actuator/health");
    private static final int MAX_HEADER_LENGTH = 4096;
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final byte[] secret;

    public EdgeProxyFilter(EdgeProxyProperties properties) {
        if (properties.enabled()) {
            this.secret = properties.proxySecret()
                    .getBytes(StandardCharsets.UTF_8);
            if (this.secret.length < 32) {
                log.warn("EDGE_PROXY_SECRET curto ({} bytes); use pelo "
                        + "menos 32 bytes aleatorios", this.secret.length);
            }
            log.info("Validacao de borda ativa: trafego sem assinatura "
                    + "da Netlify sera rejeitado (exceto health check)");
        } else {
            this.secret = null;
            log.warn("EDGE_PROXY_SECRET nao configurado: acesso direto "
                    + "a origem continua aceito (ver docs/edge-proxy.md)");
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain)
            throws ServletException, IOException {
        if (secret == null || isHealthCheck(request)
                || isSignedByEdge(request.getHeader(SIGNATURE_HEADER))) {
            chain.doFilter(request, response);
            return;
        }
        log.warn("Acesso direto sem assinatura de borda rejeitado: {} {}",
                request.getMethod(), request.getRequestURI());
        writeForbidden(response, request.getRequestURI());
    }

    private boolean isHealthCheck(HttpServletRequest request) {
        String method = request.getMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            return false;
        }
        String path = request.getRequestURI()
                .substring(request.getContextPath().length());
        return HEALTH_PATHS.contains(path);
    }

    private boolean isSignedByEdge(String header) {
        if (header == null || header.isBlank()
                || header.length() > MAX_HEADER_LENGTH) {
            return false;
        }
        String[] parts = header.split("\\.", -1);
        if (parts.length != 3) {
            return false;
        }
        try {
            JsonNode joseHeader = MAPPER.readTree(
                    Base64.getUrlDecoder().decode(parts[0]));
            if (!"HS256".equals(joseHeader.path("alg").asText())) {
                return false;
            }
            byte[] provided = Base64.getUrlDecoder().decode(parts[2]);
            byte[] expected = hmac(parts[0] + "." + parts[1]);
            // Tempo constante: nao vaza quantos bytes conferem.
            if (!MessageDigest.isEqual(expected, provided)) {
                return false;
            }
            // Payload so e confiavel depois da assinatura conferir.
            JsonNode payload = MAPPER.readTree(
                    Base64.getUrlDecoder().decode(parts[1]));
            return "netlify".equals(payload.path("iss").asText())
                    && payload.path("exp").asLong(0)
                            > Instant.now().getEpochSecond();
        } catch (Exception e) {
            return false;
        }
    }

    private byte[] hmac(String signingInput) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret, "HmacSHA256"));
        return mac.doFinal(signingInput.getBytes(StandardCharsets.US_ASCII));
    }

    private static void writeForbidden(HttpServletResponse response,
                                       String path) throws IOException {
        response.setStatus(403);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        String safePath = path.replace("\\", "").replace("\"", "");
        response.getWriter().write(
                "{\"timeStamp\":\"" + LocalDateTime.now()
                        + "\",\"status\":\"FORBIDDEN\""
                        + ",\"statusCode\":403"
                        + ",\"code\":\"EDGE_PROXY_REQUIRED\""
                        + ",\"message\":\"Acesso direto não permitido.\""
                        + ",\"path\":\"" + safePath + "\"}");
    }
}
