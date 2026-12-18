package com.myportfy.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PortfolioIntegrationTest extends IntegrationTestSupport {

    private LoginResult owner;
    private LoginResult otherUser;

    @BeforeEach
    void setUp() throws Exception {
        owner = registerConfirmAndLogin("maria", "maria@example.com");
        otherUser = registerConfirmAndLogin("joao", "joao@example.com");
    }

    private String portfolioJson(String displayName) {
        return """
                {
                  "displayName": "%s",
                  "headline": "Headline de %s",
                  "bio": "Bio de %s",
                  "photoUrl": "https://example.com/foto.png",
                  "accentColor": "#DC143C",
                  "headingFont": "Montserrat",
                  "bodyFont": "Open Sans",
                  "sections": [
                    {"type": "HERO", "title": "Início", "text": "Oi!", "visible": true, "sortOrder": 0, "items": []},
                    {"type": "PROJECTS", "title": "Projetos", "visible": true, "sortOrder": 1,
                     "items": [{"title": "Projeto X", "description": "Descricao X", "sortOrder": 0}]},
                    {"type": "CUSTOM", "title": "Oculta", "text": "Segredo", "visible": false, "sortOrder": 2, "items": []}
                  ]
                }
                """.formatted(displayName, displayName, displayName);
    }

    @Test
    void getMeCriaPortfolioPadraoEditavel() throws Exception {
        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("maria"))
                .andExpect(jsonPath("$.displayName").value("Maria Silva"))
                .andExpect(jsonPath("$.accentColor").value("#5CEBAE"))
                .andExpect(jsonPath("$.sections", hasSize(6)))
                .andExpect(jsonPath("$.sections[0].type").value("HERO"))
                .andExpect(jsonPath("$.sections[2].items", hasSize(3)));
    }

    @Test
    void salvarERelerPortfolioDoDono() throws Exception {
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.accentColor").value("#DC143C"))
                .andExpect(jsonPath("$.sections", hasSize(3)))
                .andExpect(jsonPath("$.sections[1].items[0].title").value("Projeto X"))
                .andExpect(jsonPath("$.sections[2].visible").value(false));

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.sections", hasSize(3)));
    }

    @Test
    void usuarioNaoAlteraPortfolioDeOutro() throws Exception {
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk());

        // O outro usuário salva o dele; o da Maria continua intacto.
        mockMvc.perform(put("/templates/me").cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("João Dev")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("joao"));

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"));
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"));
    }

    @Test
    void byUsernamePublicoSemLoginE404ParaInexistente() throws Exception {
        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/templates/by-username/MARIA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("maria"))
                .andExpect(jsonPath("$.displayName").value("Maria Silva"));

        mockMvc.perform(get("/templates/by-username/ninguem"))
                .andExpect(status().isNotFound());
    }

    @Test
    void byUsernameDeRecemCadastradoRetornaPadraoSemSalvarNoEditor() throws Exception {
        // otherUser nunca chamou /templates/me nem salvou nada.
        mockMvc.perform(get("/templates/by-username/joao"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("joao"))
                .andExpect(jsonPath("$.displayName").value("Maria Silva"))
                .andExpect(jsonPath("$.sections", hasSize(6)));
    }

    @Test
    void meExigeAutenticacao() throws Exception {
        mockMvc.perform(get("/templates/me"))
                .andExpect(status().is4xxClientError());
        mockMvc.perform(put("/templates/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Invasor")))
                .andExpect(status().is4xxClientError());
    }
}
