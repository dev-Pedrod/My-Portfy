package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * LinkedIn habilitado por env (#461): com client id/secret no
 * ambiente, o provedor aparece na lista pública e o início do
 * fluxo redireciona para a autorização do LinkedIn com os escopos
 * OIDC e o nonce. Sem as envs, ele some (provado na suíte da
 * fundação, que roda sem elas).
 */
@TestPropertySource(properties = {"oauth.linkedin.client-id=client-123", "oauth.linkedin.client-secret=secret-xyz"})
class LinkedInProviderRegistrationIntegrationTest extends IntegrationTestSupport {

    @Test
    void linkedInApareceNosProvedoresHabilitados() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).contains("\"LINKEDIN\"");
    }

    @Test
    void inicioDoFluxoRedirecionaParaOLinkedInComEscoposENonce() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/linkedin/authorize"))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        String location = result.getResponse().getHeader("Location");
        assertThat(location)
                .startsWith("https://www.linkedin.com/oauth/v2/authorization")
                .contains("response_type=code")
                .contains("client_id=client-123")
                .contains("scope=openid%20profile%20email")
                .contains("nonce=")
                .contains("state=");
        assertThat(result.getResponse().getCookie("oauth_pending")).isNotNull();
    }
}
