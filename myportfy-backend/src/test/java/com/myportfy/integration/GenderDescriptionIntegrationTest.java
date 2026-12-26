package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Texto livre do gênero "Outro" (#589): grava no cadastro e na edição
 * de perfil, só aparece na resposta da própria conta e some ao trocar
 * o gênero para MALE/FEMALE.
 */
class GenderDescriptionIntegrationTest extends IntegrationTestSupport {

    private void register(String username, String email, String gender, String description) throws Exception {
        String descriptionField = description == null ? "" : ", \"genderDescription\": \"" + description + "\"";
        String body =
                """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "%s"%s
                }
                """
                        .formatted(email, username, PASSWORD, PASSWORD, gender, descriptionField);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    private LoginResult registerConfirmAndLogin(String username, String email, String gender, String description)
            throws Exception {
        register(username, email, gender, description);
        confirmAccount(username);
        return login(username);
    }

    @Test
    void cadastroComOutroGravaEDevolveOTextoNaPropriaConta() throws Exception {
        LoginResult user = registerConfirmAndLogin("livre", "livre@example.com", "OTHER", "  não-binárie  ");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("OTHER"))
                // O texto volta aparado.
                .andExpect(jsonPath("$.genderDescription").value("não-binárie"));
    }

    @Test
    void cadastroForaDeOutroIgnoraOTexto() throws Exception {
        LoginResult user = registerConfirmAndLogin("binaria", "binaria@example.com", "FEMALE", "não devia gravar");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.genderDescription").doesNotExist());
    }

    @Test
    void trocarGeneroLimpaOTextoEMudarOTextoFunciona() throws Exception {
        LoginResult user = registerConfirmAndLogin("troca", "troca@example.com", "OTHER", "agênero");

        String editText =
                """
                {"fullName": "Maria Silva", "genderDescription": "gênero fluido"}
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(editText))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.genderDescription").value("gênero fluido"));

        // Trocar para FEMALE limpa o texto mesmo sem mandar o campo.
        String switchGender = """
                {"fullName": "Maria Silva", "gender": "FEMALE"}
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(switchGender))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("FEMALE"))
                .andExpect(jsonPath("$.genderDescription").doesNotExist());
    }

    @Test
    void textoAcimaDe60CaracteresEhRejeitado() throws Exception {
        LoginResult user = registerConfirmAndLogin("longo", "longo@example.com", "OTHER", "curto");
        String body = """
                {"fullName": "Maria Silva", "genderDescription": "%s"}
                """
                .formatted("x".repeat(61));

        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                // Validação de request neste controlador responde 422.
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void perfilPublicoNaoExpoeOTexto() throws Exception {
        registerConfirmAndLogin("exposta", "exposta@example.com", "OTHER", "só meu");
        LoginResult visitor = registerConfirmAndLogin("visita", "visita@example.com");

        // Superfície viva do perfil público (#751): a antiga busca
        // por username saiu; quem guarda o campo é /users/{username}/profile.
        mockMvc.perform(get("/users/exposta/profile").cookie(visitor.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.genderDescription").doesNotExist());
    }
}
