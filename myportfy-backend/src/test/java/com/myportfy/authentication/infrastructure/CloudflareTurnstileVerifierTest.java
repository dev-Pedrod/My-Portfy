package com.myportfy.authentication.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Adaptador Turnstile com dublê HTTP (#880): o veredito é o
 * {@code success} do siteverify; recusa, erro do provedor e rede
 * fora contam como inválido (falha fechado); sem secret, o
 * desafio nasce desligado e nenhuma chamada sai.
 */
class CloudflareTurnstileVerifierTest {

    private static final String SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    private MockRestServiceServer server;
    private CloudflareTurnstileVerifier verifier;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        verifier = new CloudflareTurnstileVerifier(
                builder.build(), new TurnstileProperties("secret-de-teste", SITEVERIFY, false));
    }

    @Test
    void tokenAceitoPeloSiteverifyEhValido() {
        server.expect(requestTo(SITEVERIFY))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("secret=secret-de-teste")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("response=token-bom")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("remoteip=203.0.113.7")))
                .andRespond(withSuccess("{\"success\":true,\"error-codes\":[]}", MediaType.APPLICATION_JSON));

        assertThat(verifier.verify("token-bom", "203.0.113.7")).isTrue();
        server.verify();
    }

    @Test
    void tokenRecusadoPeloSiteverifyEhInvalido() {
        server.expect(requestTo(SITEVERIFY))
                .andRespond(withSuccess(
                        "{\"success\":false,\"error-codes\":[\"invalid-input-response\"]}",
                        MediaType.APPLICATION_JSON));

        assertThat(verifier.verify("token-ruim", "203.0.113.7")).isFalse();
        server.verify();
    }

    @Test
    void erroDoProvedorContaComoInvalido() {
        server.expect(requestTo(SITEVERIFY)).andRespond(withServerError());

        assertThat(verifier.verify("token-qualquer", "203.0.113.7")).isFalse();
        server.verify();
    }

    @Test
    void semSecretDesafioDesligadoENenhumaChamadaSai() {
        CloudflareTurnstileVerifier disabled = new CloudflareTurnstileVerifier(
                RestClient.builder().build(), new TurnstileProperties("", SITEVERIFY, false));

        assertThat(disabled.isEnabled()).isFalse();
        assertThat(disabled.verify("token-qualquer", "203.0.113.7")).isFalse();
        server.verify();
    }
}
