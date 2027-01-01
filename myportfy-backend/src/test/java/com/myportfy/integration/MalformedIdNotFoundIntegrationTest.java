package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

/**
 * Id numérico mal formado é 404, não 500 (#533): a conversão de
 * {@code @PathVariable}/{@code @RequestParam} numérico falhava sem
 * handler e caía no erro genérico, poluindo métricas e alertas de
 * 5xx. Amostra representativa dos controllers afetados + a rota
 * /users/reactivate-user (removida na #497, revivida na #763), cujo
 * parâmetro ausente também não pode virar 500.
 */
class MalformedIdNotFoundIntegrationTest extends IntegrationTestSupport {

    @Test
    void idsMalFormadosRetornam404() throws Exception {
        LoginResult login = registerConfirmAndLogin("leitor", "leitor@example.com");

        mockMvc.perform(get("/users/abc").cookie(login.cookie()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        // A rota foi removida na #497 e REVIVIDA na #763 (retorno do link
        // de reativação): sem o parâmetro token, a resposta é 400 de token
        // inválido — nunca o 500 de parâmetro ausente.
        mockMvc.perform(post("/users/reactivate-user").cookie(login.cookie()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONFIRMATION_TOKEN_INVALID"));
        mockMvc.perform(get("/posts/abc/comments").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(post("/notifications/abc/read").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(delete("/templates/me/presets/abc").cookie(login.cookie()))
                .andExpect(status().isNotFound());
        // Fila de moderação é só de admin: para usuário comum, o
        // portão de papel responde 403 antes de qualquer resolução
        // da referência (#1117) — sem oráculo de existência. Admin
        // com id sequencial recebe 404 (ModerationPublicIdIntegrationTest).
        mockMvc.perform(post("/moderation/cases/abc/dismiss").cookie(login.cookie()))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/reports/abc").cookie(login.cookie())).andExpect(status().isNotFound());
    }

    @Test
    void parametroNumericoMalFormadoRetorna404() throws Exception {
        LoginResult login = registerConfirmAndLogin("leitor2", "leitor2@example.com");

        mockMvc.perform(get("/posts").param("categoryId", "abc").cookie(login.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/search").param("page", "abc").cookie(login.cookie()))
                .andExpect(status().isNotFound());
    }
}
