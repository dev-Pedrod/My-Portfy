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
                     "itemLayout": "cards", "itemBackgroundColor": "#101522",
                     "itemTextColor": "#FCFCFC", "itemBorderColor": "#5CEBAE",
                     "itemSize": "large", "itemSpacing": "spacious",
                     "items": [{"title": "Projeto X", "description": "Descricao X", "sortOrder": 0}]},
                    {"type": "CONTACT", "title": "Contato", "visible": true, "sortOrder": 2,
                     "socialDisplay": "icon-text",
                     "items": [
                       {"title": "GitHub", "linkUrl": "https://github.com/maria", "sortOrder": 0, "icon": "github"},
                       {"title": "WhatsApp", "linkUrl": "https://wa.me/5511999999999", "sortOrder": 1, "icon": "whatsapp"},
                       {"title": "E-mail", "linkUrl": "mailto:maria@example.com", "sortOrder": 2, "icon": "email"}
                     ]},
                    {"type": "CUSTOM", "title": "Oculta", "text": "Segredo", "visible": false, "sortOrder": 3, "items": []}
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
                .andExpect(jsonPath("$.sections", hasSize(4)))
                .andExpect(jsonPath("$.sections[1].items[0].title").value("Projeto X"))
                .andExpect(jsonPath("$.sections[1].itemLayout").value("cards"))
                .andExpect(jsonPath("$.sections[1].itemBackgroundColor").value("#101522"))
                .andExpect(jsonPath("$.sections[1].itemSize").value("large"))
                .andExpect(jsonPath("$.sections[2].socialDisplay").value("icon-text"))
                .andExpect(jsonPath("$.sections[2].items[0].icon").value("github"))
                .andExpect(jsonPath("$.sections[2].items[1].linkUrl").value("https://wa.me/5511999999999"))
                .andExpect(jsonPath("$.sections[2].items[2].linkUrl").value("mailto:maria@example.com"))
                .andExpect(jsonPath("$.sections[3].visible").value(false));

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.sections", hasSize(4)));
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
    void salvarPersonalizacaoAvancadaEReler() throws Exception {
        String json = """
                {
                  "displayName": "Maria Dev",
                  "accentColor": "#5CEBAE",
                  "headingFont": "Playfair Display",
                  "bodyFont": "Inter",
                  "backgroundColor": "#FFF8E7",
                  "textColor": "#333333",
                  "headingColor": "#101522",
                  "buttonColor": "#DC143C",
                  "buttonTextColor": "#FFFFFF",
                  "logoColor": "#FF8A7A",
                  "logoText": "MD",
                  "ctaText": "Vamos conversar",
                  "showNavbar": false,
                  "heroAlignment": "center",
                  "containerWidth": "wide",
                  "sectionSpacing": "spacious",
                  "borderRadius": "square",
                  "buttonStyle": "outline",
                  "sections": []
                }
                """;
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.backgroundColor").value("#FFF8E7"))
                .andExpect(jsonPath("$.logoText").value("MD"))
                .andExpect(jsonPath("$.ctaText").value("Vamos conversar"))
                .andExpect(jsonPath("$.showNavbar").value(false))
                .andExpect(jsonPath("$.heroAlignment").value("center"))
                .andExpect(jsonPath("$.buttonStyle").value("outline"));
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headingFont").value("Playfair Display"))
                .andExpect(jsonPath("$.containerWidth").value("wide"));
    }

    @Test
    void personalizacaoInvalidaRetorna422() throws Exception {
        String json = """
                {"displayName": "Maria Dev", "backgroundColor": "vermelho",
                 "heroAlignment": "right", "sections": []}
                """;
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isUnprocessableEntity());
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
