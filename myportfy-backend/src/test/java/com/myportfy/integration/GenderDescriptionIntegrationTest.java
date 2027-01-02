package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Texto livre do gênero "Outro" (#589): grava no cadastro e na edição
 * de perfil e some ao trocar o gênero para MALE/FEMALE. Desde a #1128
 * ele volta na resposta da própria conta (GET/PUT /users/me), porque
 * a tela de edição do perfil o lê para preencher o campo; na #926 ele
 * tinha sido omitido de todas as respostas por falta de consumidor.
 * Nas respostas públicas ele segue ausente.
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
    void cadastroComOutroGravaOTextoEDevolveNaPropriaConta() throws Exception {
        LoginResult user = registerConfirmAndLogin("livre", "livre@example.com", "OTHER", "  não-binárie  ");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("OTHER"))
                // #1128: a edição de perfil lê o texto da própria
                // conta, então ele volta aparado nesta resposta.
                .andExpect(jsonPath("$.genderDescription").value("não-binárie"));

        // Gravado aparado, conferido no dado persistido.
        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("livre").getGenderDescription())
                .isEqualTo("não-binárie");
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
                // #1128: a resposta da edição devolve o texto salvo.
                .andExpect(jsonPath("$.genderDescription").value("gênero fluido"));
        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("troca").getGenderDescription())
                .isEqualTo("gênero fluido");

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
        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("troca").getGenderDescription())
                .isNull();
    }

    @Test
    void edicaoComOutroDevolveOTextoNoGetETrocarParaMaleLimpa() throws Exception {
        LoginResult user = registerConfirmAndLogin("idaevolta", "idaevolta@example.com", "OTHER", null);

        // Regressão da #1128: a edição salvava o texto, mas o GET
        // /users/me não o devolvia e a tela recarregava o campo vazio.
        String edit =
                """
                {"fullName": "Maria Silva", "gender": "OTHER", "genderDescription": "pangênero"}
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(edit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.genderDescription").value("pangênero"));

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("OTHER"))
                .andExpect(jsonPath("$.genderDescription").value("pangênero"));

        // Trocar para MALE limpa o texto: o GET volta sem o campo.
        String switchToMale = """
                {"fullName": "Maria Silva", "gender": "MALE"}
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(switchToMale))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("MALE"))
                .andExpect(jsonPath("$.genderDescription").doesNotExist());

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gender").value("MALE"))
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
