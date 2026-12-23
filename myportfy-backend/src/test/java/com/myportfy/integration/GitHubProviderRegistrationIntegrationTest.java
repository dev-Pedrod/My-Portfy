package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * GitHub habilitado por env (#460): com client id/secret no
 * ambiente, o provedor aparece na lista pública e o início do
 * fluxo redireciona para a autorização do GitHub com PKCE S256 e
 * escopo mínimo. Sem as envs, ele some (provado na suíte da
 * fundação, que roda sem elas).
 */
@TestPropertySource(properties = {"oauth.github.client-id=client-123", "oauth.github.client-secret=secret-xyz"})
class GitHubProviderRegistrationIntegrationTest extends IntegrationTestSupport {

    @Test
    void gitHubApareceNosProvedoresHabilitados() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).contains("\"GITHUB\"");
    }

    @Test
    void inicioDoFluxoRedirecionaParaOGitHubComPkceEEscopo() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/github/authorize"))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        String location = result.getResponse().getHeader("Location");
        assertThat(location)
                .startsWith("https://github.com/login/oauth/authorize")
                .contains("client_id=client-123")
                .contains("scope=read:user%20user:email")
                .contains("code_challenge_method=S256")
                .contains("code_challenge=")
                .contains("state=");
        assertThat(result.getResponse().getCookie("oauth_pending")).isNotNull();
    }
}
