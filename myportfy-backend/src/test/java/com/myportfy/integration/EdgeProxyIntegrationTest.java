package com.myportfy.integration;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Com {@code EDGE_PROXY_SECRET} configurado (ativacao feita), a
 * aplicacao inteira so aceita trafego assinado pela borda da
 * Netlify: acesso direto a origem e 403 mesmo forjando
 * X-Forwarded-For, via borda passa e o health check do Render
 * continua subindo sem assinatura.
 */
@TestPropertySource(properties =
        "edge.proxy-secret=segredo-de-integracao-com-32-bytes-ou-mais")
class EdgeProxyIntegrationTest extends IntegrationTestSupport {

    private static final String SECRET =
            "segredo-de-integracao-com-32-bytes-ou-mais";

    private String validSignature() throws Exception {
        String header = base64Url("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
        String payload = base64Url("{\"deploy_context\":\"production\","
                + "\"exp\":" + (Instant.now().getEpochSecond() + 300)
                + ",\"iss\":\"netlify\","
                + "\"site_url\":\"https://dev-myportfy.netlify.app\"}");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(
                SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(mac.doFinal((header + "." + payload)
                        .getBytes(StandardCharsets.US_ASCII)));
        return header + "." + payload + "." + signature;
    }

    private static String base64Url(String json) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(json.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void acessoDiretoSemAssinaturaEh403MesmoForjandoXff()
            throws Exception {
        mockMvc.perform(get("/posts")
                        .header("X-Forwarded-For", "1.2.3.4"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code")
                        .value("EDGE_PROXY_REQUIRED"));
        mockMvc.perform(post("/login")
                        .header("X-Forwarded-For", "5.6.7.8")
                        .contentType("application/json")
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void viaBordaAssinadaPassa() throws Exception {
        mockMvc.perform(get("/posts")
                        .header("x-nf-sign", validSignature()))
                .andExpect(status().isOk());
    }

    @Test
    void healthCheckSobeSemAssinatura() throws Exception {
        mockMvc.perform(get("/health")).andExpect(status().isOk());
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }
}
