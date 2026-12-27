package com.myportfy.shared.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.integration.IntegrationTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas transversais (#927): health e os
 * dois corpos de erro que o front lê ({@code code}/{@code message} e
 * a lista de validação). Ver {@link ResponseContract}.
 */
class SharedResponseContractTest extends IntegrationTestSupport {

    @Test
    void health() throws Exception {
        MvcResult result =
                mockMvc.perform(get("/health")).andExpect(status().isOk()).andReturn();

        ResponseContract.assertShape("health", result);
    }

    @Test
    void erroDeDominioTemCodigoEMensagem() throws Exception {
        LoginResult comum = registerConfirmAndLogin("c927comum", "c927comum@example.com");

        MvcResult result = mockMvc.perform(get("/moderation/cases").cookie(comum.cookie()))
                .andExpect(status().isForbidden())
                .andReturn();

        ResponseContract.assertShape("error-response", result);
    }

    @Test
    void erroDeValidacaoListaOsCampos() throws Exception {
        MvcResult result = mockMvc.perform(
                        post("/users").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableEntity())
                .andReturn();

        ResponseContract.assertShape("validation-error", result);
    }
}
