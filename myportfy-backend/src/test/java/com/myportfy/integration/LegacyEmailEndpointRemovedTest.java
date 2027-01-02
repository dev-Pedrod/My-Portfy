package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class LegacyEmailEndpointRemovedTest extends IntegrationTestSupport {

    // Regressão da #158 — coberto por este teste (auditoria #734).
    @Test
    void postEmailsSendNaoExisteMais() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");
        LoginResult login = login("maria");

        // Endpoint legado permitia HTML cru com o remetente oficial.
        mockMvc.perform(post("/emails/send")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailTo\":\"maria@example.com\"," + "\"subject\":\"x\",\"content\":\"<b>x</b>\"}"))
                .andExpect(status().isNotFound());
    }
}
