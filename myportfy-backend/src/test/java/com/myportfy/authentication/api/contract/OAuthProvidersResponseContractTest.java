package com.myportfy.authentication.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contrato de forma da lista de provedores sociais habilitados
 * (#927): com o GitHub configurado por env, a lista tem um item —
 * sem provedor, o array vazio não fixaria a forma do item. Ver
 * {@link ResponseContract}.
 */
@TestPropertySource(properties = {"oauth.github.client-id=client-123", "oauth.github.client-secret=<redacted>"})
class OAuthProvidersResponseContractTest extends IntegrationTestSupport {

    @Test
    void provedoresHabilitados() throws Exception {
        MvcResult result = mockMvc.perform(get("/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("oauth-providers", result);
    }
}
