package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Troca de senha revoga o access JWT ja emitido (claim tv antiga),
 * sem esperar a expiracao de 15 min; login novo funciona.
 */
class TokenVersionRevocationIntegrationTest extends IntegrationTestSupport {

    // Regressão da #165 — coberto por este teste (auditoria #734).
    @Test
    void jwtAntigoNaoAutenticaAposTrocaDeSenha() throws Exception {
        LoginResult login = registerConfirmAndLogin("token-version", "token-version@example.com");

        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isOk());

        String change =
                """
                {"currentPassword": "%s", "newPassword": "NovaSenha@123",
                 "confirmPassword": "NovaSenha@123"}
                """
                        .formatted(PASSWORD);
        mockMvc.perform(put("/users/me/password")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(change))
                .andExpect(status().isNoContent());

        // Mesmo cookie de antes da troca: nao autentica mais.
        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isUnauthorized());

        // Login com a senha nova emite token da versao vigente.
        String body = "{\"username\": \"token-version\"," + " \"password\": \"NovaSenha@123\"}";
        var result = mockMvc.perform(
                        post("/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn();
        mockMvc.perform(get("/users/me")
                        .cookie(result.getResponse()
                                .getCookie(
                                        com.myportfy.authentication.infrastructure.security.JwtTokenService
                                                .COOKIE_NAME)))
                .andExpect(status().isOk());
    }
}
