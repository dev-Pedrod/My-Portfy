package com.myportfy.integration;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Biografia do perfil social na edição (#1045): o limite sobe de
 * 160 para 255 caracteres e as quebras de linha gravam e voltam
 * intactas — a guarda das quebras (máx. 3, máx. 1 linha em branco)
 * mora no front; a API garante o teto de caracteres. Acima de 255,
 * 422 com o erro no campo {@code biography}, como nas demais
 * validações de borda.
 */
class ProfileBiographyUpdateIntegrationTest extends IntegrationTestSupport {

    private LoginResult user;

    @BeforeEach
    void setUp() throws Exception {
        user = registerConfirmAndLogin("biografia", "biografia1045@example.com");
    }

    private ResultActions updateProfile(String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(user.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void bioDe255CaracteresComQuebrasSalvaEVoitaIntacta() throws Exception {
        // 4 linhas (3 quebras, 1 linha em branco), 200+ caracteres:
        // acima do teto antigo de 160, dentro do novo de 255.
        String bio = "Desenvolvedora front-end.\n\n"
                + "Trabalho com React, TypeScript e design systems há seis anos, "
                + "sempre com foco em acessibilidade e performance.\n"
                + "Fora do código, fotografo cidades e coleciono discos de vinil raros.";
        updateProfile("{\"fullName\":\"Maria Silva\",\"biography\":\"" + bio.replace("\n", "\\n") + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.biography").value(bio));

        // E o GET /users/me devolve a mesma bio, quebras incluídas.
        mockMvc.perform(get("/users/me").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.biography").value(bio));
    }

    @Test
    void bioDe255ExatosPassaEADe256Volta422() throws Exception {
        updateProfile("{\"fullName\":\"Maria Silva\",\"biography\":\"" + "a".repeat(255) + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.biography").value("a".repeat(255)));

        updateProfile("{\"fullName\":\"Maria Silva\",\"biography\":\"" + "a".repeat(256) + "\"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("biography")))
                .andExpect(jsonPath("$.errors[*].message", hasItem("A biografia deve ter no máximo 255 caracteres.")));
    }
}
