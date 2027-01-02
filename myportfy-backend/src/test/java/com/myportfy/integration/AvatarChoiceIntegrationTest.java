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
 * Escolha de avatar (#1166): o cadastro grava a escolha da etapa de
 * avatar, a edição de perfil troca e limpa a escolha pelo PUT
 * /users/me, e documento fora das listas da biblioteca é recusado
 * nos dois caminhos. Sem escolha, a resposta não carrega o campo e
 * o front resolve o avatar padrão (bolinha).
 */
class AvatarChoiceIntegrationTest extends IntegrationTestSupport {

    private static final String PERSONA = "{\"kind\":\"PERSONA\",\"id\":\"m5\"}";

    private static final String CUSTOM =
            "{\"kind\":\"CUSTOM\",\"skinColor\":\"92594B\",\"hair\":\"Pigtails\",\"hairColor\":\"F2C94C\","
                    + "\"eyes\":\"Glasses\",\"mouth\":\"Laugh\",\"facialHair\":\"Goatee\",\"body\":\"Stripes\","
                    + "\"bodyColor\":\"F55D81\"}";

    private static String asJsonString(String raw) {
        return "\"" + raw.replace("\"", "\\\"") + "\"";
    }

    private void register(String username, String email, String avatarChoiceDocument) throws Exception {
        String choiceField =
                avatarChoiceDocument == null ? "" : ", \"avatarChoice\": " + asJsonString(avatarChoiceDocument);
        String body =
                """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"%s
                }
                """
                        .formatted(email, username, PASSWORD, PASSWORD, choiceField);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    @Test
    void cadastroComAvatarDaGaleriaGravaEDevolveNaPropriaConta() throws Exception {
        register("galeria", "galeria@example.com", PERSONA);
        confirmAccount("galeria");
        LoginResult user = login("galeria");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").value(PERSONA));

        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("galeria").getAvatarChoice())
                .isEqualTo(PERSONA);
    }

    @Test
    void cadastroComAvatarMontadoGravaCanonico() throws Exception {
        register("montado", "montado@example.com", CUSTOM);
        confirmAccount("montado");
        LoginResult user = login("montado");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").value(CUSTOM));
    }

    @Test
    void cadastroSemEscolhaNaoCarregaOCampo() throws Exception {
        register("bolinha", "bolinha@example.com", null);
        confirmAccount("bolinha");
        LoginResult user = login("bolinha");

        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").doesNotExist());
    }

    @Test
    void cadastroComEscolhaInvalidaEhRecusado() throws Exception {
        String body =
                """
                {
                  "email": "invalida@example.com",
                  "fullName": "Maria Silva",
                  "username": "invalida",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE",
                  "avatarChoice": "{\\"kind\\":\\"PERSONA\\",\\"id\\":\\"f9\\"}"
                }
                """
                        .formatted(PASSWORD, PASSWORD);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableEntity());
        assertThat(userRepository.findByUsernameIgnoreCase("invalida")).isNull();
    }

    @Test
    void edicaoTrocaELimpaAEscolha() throws Exception {
        LoginResult user = registerConfirmAndLogin("editora", "editora@example.com");

        String setBody = "{\"fullName\": \"Maria Silva\", \"avatarChoice\": " + asJsonString(CUSTOM) + "}";
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(setBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").value(CUSTOM));

        String clearBody = "{\"fullName\": \"Maria Silva\", \"avatarChoice\": \"\"}";
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(clearBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").doesNotExist());

        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("editora").getAvatarChoice())
                .isNull();
    }

    @Test
    void edicaoComEscolhaInvalidaEh422() throws Exception {
        LoginResult user = registerConfirmAndLogin("rigorosa", "rigorosa@example.com");

        String body = "{\"fullName\": \"Maria Silva\", \"avatarChoice\": "
                + asJsonString("{\"kind\":\"PERSONA\",\"id\":\"z9\"}") + "}";
        mockMvc.perform(put("/users/me")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("AVATAR_CHOICE_INVALID"));
    }

    @Test
    void escolhaApareceNaSuperficieDeAutor() throws Exception {
        register("autora", "autora@example.com", PERSONA);
        confirmAccount("autora");
        LoginResult leitor = registerConfirmAndLogin("leitora", "leitora@example.com");
        String publicId =
                userRepository.findByUsernameIgnoreCase("autora").getPublicId().toString();

        mockMvc.perform(get("/users/" + publicId).cookie(leitor.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarChoice").value(PERSONA));
    }
}
