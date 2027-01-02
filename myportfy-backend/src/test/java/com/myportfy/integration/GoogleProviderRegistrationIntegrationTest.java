package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Google habilitado por env (#459): com client id/secret no
 * ambiente, o provedor aparece na lista pública e o início do
 * fluxo redireciona para a autorização do Google com PKCE S256,
 * nonce e escopo mínimo. Sem as envs, ele some (provado na suíte
 * da fundação, que roda sem elas).
 */
@TestPropertySource(properties = {"oauth.google.client-id=client-123", "oauth.google.client-secret=secret-xyz"})
class GoogleProviderRegistrationIntegrationTest extends IntegrationTestSupport {

    @Test
    void googleApareceNosProvedoresHabilitados() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).contains("\"GOOGLE\"");
    }

    @Test
    void inicioDoFluxoRedirecionaParaOGoogleComPkceENonce() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/google/authorize"))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        String location = result.getResponse().getHeader("Location");
        assertThat(location)
                .startsWith("https://accounts.google.com/o/oauth2/v2/auth")
                .contains("client_id=client-123")
                .contains("response_type=code")
                .contains("code_challenge_method=S256")
                .contains("code_challenge=")
                .contains("nonce=")
                .contains("state=");
        assertThat(result.getResponse().getCookie("oauth_pending")).isNotNull();
    }
}
