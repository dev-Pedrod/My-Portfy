package com.myportfy.identity.infrastructure.security;

import com.myportfy.shared.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.application.ratelimit.RateLimitProperties;
import com.myportfy.shared.infrastructure.config.EdgeProxyProperties;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Borda Netlify → Render: com o segredo configurado, acesso direto
 * à origem (1 proxy só, X-Forwarded-For forjável) é rejeitado e só
 * o tráfego assinado pela Netlify (x-nf-sign, JWS HS256 do signed
 * proxy) passa — aí os 2 proxies confiáveis valem e variar o trecho
 * inventado do XFF não muda o IP do rate limit. Sem o segredo, o
 * comportamento atual continua (rollout sem derrubar o site) e o
 * health check do Render é sempre isento.
 */
class EdgeProxyFilterTest {

    private static final String SECRET =
            "segredo-de-teste-com-mais-de-32-bytes!!";

    private final EdgeProxyFilter filter =
            new EdgeProxyFilter(new EdgeProxyProperties(SECRET));

    private record Result(int status, boolean chained, String body) {
    }

    private Result run(EdgeProxyFilter edgeFilter, String method,
                       String path, String signature) throws Exception {
        MockHttpServletRequest request =
                new MockHttpServletRequest(method, path);
        if (signature != null) {
            request.addHeader(EdgeProxyFilter.SIGNATURE_HEADER, signature);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean chained = new AtomicBoolean();
        FilterChain chain = (req, res) -> chained.set(true);
        edgeFilter.doFilter(request, response, chain);
        return new Result(response.getStatus(), chained.get(),
                response.getContentAsString());
    }

    /** Monta um x-nf-sign como o da Netlify: JWS HS256, iss/exp. */
    private String sign(String secret, String alg, long exp)
            throws Exception {
        String header = base64Url("{\"alg\":\"" + alg + "\",\"typ\":\"JWT\"}");
        String payload = base64Url("{\"deploy_context\":\"production\","
                + "\"exp\":" + exp + ",\"iss\":\"netlify\","
                + "\"netlify_id\":\"00000000-0000-0000-0000-000000000000\","
                + "\"site_url\":\"https://dev-myportfy.netlify.app\"}");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(
                secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(mac.doFinal((header + "." + payload)
                        .getBytes(StandardCharsets.US_ASCII)));
        return header + "." + payload + "." + signature;
    }

    private String validSignature() throws Exception {
        return sign(SECRET, "HS256",
                Instant.now().getEpochSecond() + 300);
    }

    private static String base64Url(String json) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(json.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void semSegredoConfiguradoComportamentoAtualContinua()
            throws Exception {
        EdgeProxyFilter disabled =
                new EdgeProxyFilter(new EdgeProxyProperties(""));
        Result result = run(disabled, "POST", "/login", null);
        assertThat(result.chained()).isTrue();
        assertThat(result.status()).isEqualTo(200);
    }

    @Test
    void acessoDiretoSemAssinaturaEhBloqueado() throws Exception {
        Result result = run(filter, "POST", "/login", null);
        assertThat(result.chained()).isFalse();
        assertThat(result.status()).isEqualTo(403);
        assertThat(result.body()).contains("EDGE_PROXY_REQUIRED");
    }

    @Test
    void assinaturaComSegredoErradoEhBloqueada() throws Exception {
        String forged = sign("segredo-do-atacante-com-32-bytes-ou-mais",
                "HS256", Instant.now().getEpochSecond() + 300);
        Result result = run(filter, "POST", "/login", forged);
        assertThat(result.chained()).isFalse();
        assertThat(result.status()).isEqualTo(403);
    }

    @Test
    void assinaturaExpiradaOuAlgErradoEhBloqueada() throws Exception {
        String expired = sign(SECRET, "HS256",
                Instant.now().getEpochSecond() - 60);
        assertThat(run(filter, "GET", "/posts", expired).chained())
                .isFalse();
        String wrongAlg = sign(SECRET, "none",
                Instant.now().getEpochSecond() + 300);
        assertThat(run(filter, "GET", "/posts", wrongAlg).chained())
                .isFalse();
        assertThat(run(filter, "GET", "/posts", "lixo").chained())
                .isFalse();
    }

    @Test
    void viaBordaAssinadaPassa() throws Exception {
        Result result = run(filter, "POST", "/login", validSignature());
        assertThat(result.chained()).isTrue();
        assertThat(result.status()).isEqualTo(200);
    }

    @Test
    void healthCheckDoRenderEhIsento() throws Exception {
        assertThat(run(filter, "GET", "/health", null).chained()).isTrue();
        assertThat(run(filter, "GET", "/actuator/health", null).chained())
                .isTrue();
        // Isencao e so do health check: escrita no mesmo caminho, nao.
        assertThat(run(filter, "POST", "/health", null).chained())
                .isFalse();
    }

    @Test
    void xffForjadoNaoAlteraIpNaCadeiaValidada() throws Exception {
        // Trafego que passou pela borda: XFF = inventado, cliente,
        // egress da Netlify; remoteAddr = balanceador do Render.
        // Com 2 proxies confiaveis, variar o inventado nao muda a
        // chave do rate limit.
        ClientIpResolver resolver = new ClientIpResolver(
                new RateLimitProperties(2, 10_000, 5, 20, 5, 20,
                        120, 30, 60, 20, 10, 4));
        MockHttpServletRequest request =
                new MockHttpServletRequest("POST", "/login");
        request.addHeader(EdgeProxyFilter.SIGNATURE_HEADER,
                validSignature());
        request.addHeader("X-Forwarded-For",
                "1.1.1.1, 203.0.113.7, 198.51.100.2");
        request.setRemoteAddr("10.0.0.1");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean chained = new AtomicBoolean();
        filter.doFilter(request, response,
                (req, res) -> chained.set(true));
        assertThat(chained).isTrue();
        assertThat(resolver.resolve(request)).isEqualTo("203.0.113.7");

        request.removeHeader("X-Forwarded-For");
        request.addHeader("X-Forwarded-For",
                "9.9.9.9, 203.0.113.7, 198.51.100.2");
        assertThat(resolver.resolve(request)).isEqualTo("203.0.113.7");
    }
}
