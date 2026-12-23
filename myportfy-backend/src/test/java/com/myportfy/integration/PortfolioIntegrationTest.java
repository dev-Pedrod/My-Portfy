package com.myportfy.integration;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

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
                  "navProjectsLabel": "Trabalhos",
                  "navAboutLabel": "Quem sou",
                  "navContactLabel": "Fale comigo",
                  "photoShape": "arch",
                  "photoRotation": 15,
                  "sections": [
                    {"type": "HERO", "title": "Início", "text": "Oi!", "visible": true, "sortOrder": 0, "items": []},
                    {"type": "PROJECTS", "title": "Projetos", "visible": true, "sortOrder": 1,
                     "itemLayout": "cards", "itemBackgroundColor": "#101522",
                     "itemTextColor": "#FCFCFC", "itemBorderColor": "#5CEBAE",
                     "itemSize": "large", "itemSpacing": "spacious",
                     "textAlignment": "justify", "titleAlignment": "right",
                     "titleWidthPercent": 55, "textWidthPercent": 70,
                     "items": [{"title": "Projeto X", "description": "Descricao X", "imageUrl": "https://cdn.example.com/card.webp", "sortOrder": 0}]},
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
                """
                .formatted(displayName, displayName, displayName);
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
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.accentColor").value("#DC143C"))
                .andExpect(jsonPath("$.sections", hasSize(4)))
                .andExpect(jsonPath("$.sections[1].items[0].title").value("Projeto X"))
                .andExpect(jsonPath("$.sections[1].items[0].imageUrl").value("https://cdn.example.com/card.webp"))
                .andExpect(jsonPath("$.sections[1].itemLayout").value("cards"))
                .andExpect(jsonPath("$.sections[1].itemBackgroundColor").value("#101522"))
                .andExpect(jsonPath("$.sections[1].itemSize").value("large"))
                .andExpect(jsonPath("$.sections[1].textAlignment").value("justify"))
                .andExpect(jsonPath("$.sections[1].titleAlignment").value("right"))
                .andExpect(jsonPath("$.sections[1].titleWidthPercent").value(55))
                .andExpect(jsonPath("$.sections[1].textWidthPercent").value(70))
                .andExpect(jsonPath("$.navProjectsLabel").value("Trabalhos"))
                .andExpect(jsonPath("$.navAboutLabel").value("Quem sou"))
                .andExpect(jsonPath("$.photoShape").value("arch"))
                .andExpect(jsonPath("$.photoRotation").value(15.0))
                .andExpect(jsonPath("$.sections[2].socialDisplay").value("icon-text"))
                .andExpect(jsonPath("$.sections[2].items[0].icon").value("github"))
                .andExpect(jsonPath("$.sections[2].items[1].linkUrl").value("https://wa.me/5511999999999"))
                .andExpect(jsonPath("$.sections[2].items[2].linkUrl").value("mailto:maria@example.com"))
                .andExpect(jsonPath("$.sections[3].visible").value(false));

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.sections", hasSize(4)));

        // Público não recebe a seção oculta nem no JSON.
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections", hasSize(3)))
                .andExpect(jsonPath("$.sections[1].titleWidthPercent").value(55))
                .andExpect(jsonPath("$.sections[1].textWidthPercent").value(70))
                .andExpect(jsonPath(
                        "$.sections[*].title", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Oculta"))));
    }

    @Test
    void ajusteDeRecorteDoCardPersisteNoDonoENoPublico() throws Exception {
        String json = portfolioJson("Maria Dev")
                .replace(
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\"",
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\", \"imageFocusX\": 0.25, \"imageFocusY\": 0.75, \"imageScale\": 2.5");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[1].items[0].imageFocusX").value(0.25))
                .andExpect(jsonPath("$.sections[1].items[0].imageFocusY").value(0.75))
                .andExpect(jsonPath("$.sections[1].items[0].imageScale").value(2.5));

        // Leitura pública (projeção nativa) carrega o mesmo ajuste.
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[1].items[0].imageFocusX").value(0.25))
                .andExpect(jsonPath("$.sections[1].items[0].imageFocusY").value(0.75))
                .andExpect(jsonPath("$.sections[1].items[0].imageScale").value(2.5));
    }

    @Test
    void ajusteDeRecorteForaDaFaixaRetorna422() throws Exception {
        String focoInvalido = portfolioJson("Maria Dev")
                .replace(
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\"",
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\", \"imageFocusX\": 1.5");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(focoInvalido))
                .andExpect(status().isUnprocessableEntity());

        String escalaInvalida = portfolioJson("Maria Dev")
                .replace(
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\"",
                        "\"imageUrl\": \"https://cdn.example.com/card.webp\", \"imageScale\": 0.5");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(escalaInvalida))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void usuarioNaoAlteraPortfolioDeOutro() throws Exception {
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk());

        // O outro usuário salva o dele; o da Maria continua intacto.
        mockMvc.perform(put("/templates/me")
                        .cookie(otherUser.cookie())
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
        mockMvc.perform(get("/templates/me").cookie(owner.cookie())).andExpect(status().isOk());

        mockMvc.perform(get("/templates/by-username/MARIA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("maria"))
                .andExpect(jsonPath("$.displayName").value("Maria Silva"));

        mockMvc.perform(get("/templates/by-username/ninguem")).andExpect(status().isNotFound());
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
        String json =
                """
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
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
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
        String json =
                """
                {"displayName": "Maria Dev", "backgroundColor": "vermelho",
                 "heroAlignment": "right", "photoShape": "triangulo",
                 "photoRotation": 270,
                 "sections": [{"type": "ABOUT", "title": "Sobre",
                               "textAlignment": "diagonal",
                               "titleWidthPercent": 30, "items": []}]}
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void meExigeAutenticacao() throws Exception {
        mockMvc.perform(get("/templates/me")).andExpect(status().is4xxClientError());
        mockMvc.perform(put("/templates/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Invasor")))
                .andExpect(status().is4xxClientError());
    }

    private String publicIdOf(long postId) {
        Object raw = entityManager
                .createNativeQuery("select public_id from _post where id = :id")
                .setParameter("id", postId)
                .getSingleResult();
        if (raw instanceof java.util.UUID uuid) {
            return uuid.toString();
        }
        if (raw instanceof byte[] bytes && bytes.length == 16) {
            long high = 0;
            long low = 0;
            for (int i = 0; i < 8; i++) {
                high = (high << 8) | (bytes[i] & 0xFFL);
            }
            for (int i = 8; i < 16; i++) {
                low = (low << 8) | (bytes[i] & 0xFFL);
            }
            return new java.util.UUID(high, low).toString();
        }
        return raw.toString();
    }

    private long createPost(LoginResult login, String title) throws Exception {
        String body = """
                {"title": "%s", "content": "Conteudo", "categoriesId": []}
                """
                .formatted(title);
        String response = mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return Long.parseLong(response);
    }

    private String featuredJson(long... postIds) {
        StringBuilder items = new StringBuilder();
        for (int i = 0; i < postIds.length; i++) {
            if (i > 0) items.append(",");
            items.append("{\"postId\": ")
                    .append(postIds[i])
                    .append(", \"sortOrder\": ")
                    .append(i)
                    .append("}");
        }
        return """
                {"displayName": "Maria Dev", "sections": [
                  {"type": "POSTS", "title": "Publicações", "visible": true,
                   "sortOrder": 0, "items": [%s]}]}
                """
                .formatted(items);
    }

    @Test
    void secaoPublicacoesComPostsEscolhidos() throws Exception {
        long first = createPost(owner, "Primeiro post");
        long second = createPost(owner, "Segundo post");

        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(featuredJson(second, first)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].type").value("POSTS"))
                .andExpect(jsonPath("$.sections[0].items", hasSize(2)))
                .andExpect(jsonPath("$.sections[0].items[0].postId").value((int) second))
                .andExpect(jsonPath("$.sections[0].items[0].postPublicId").value(publicIdOf(second)))
                .andExpect(jsonPath("$.sections[0].items[0].title").value("Segundo post"))
                .andExpect(jsonPath("$.sections[0].items[0].description").value("Conteudo"))
                .andExpect(jsonPath("$.sections[0].items[1].title").value("Primeiro post"));

        // Público vê os destaques sem login, com contadores.
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].postPublicId").value(publicIdOf(second)))
                .andExpect(jsonPath("$.sections[0].items[0].reactionCount").value(0));

        // Seletor lista só os posts do dono, com busca.
        mockMvc.perform(get("/posts/mine?search=primeiro").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title").value("Primeiro post"));
    }

    @Test
    void secaoPublicacoesRejeitaPostDeOutroELimite() throws Exception {
        long othersPost = createPost(otherUser, "Post do outro");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(featuredJson(othersPost)))
                .andExpect(status().isUnprocessableEntity());

        long[] many = new long[7];
        for (int i = 0; i < many.length; i++) many[i] = createPost(owner, "Post " + i);
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(featuredJson(many)))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void postApagadoSomeDaSecaoSemQuebrar() throws Exception {
        long postId = createPost(owner, "Vai sumir");
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(featuredJson(postId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items", hasSize(1)));

        mockMvc.perform(delete("/posts/" + postId).cookie(owner.cookie())).andExpect(status().isNoContent());
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items", hasSize(0)));
    }

    @Test
    void publicacaoComTextoLongoSalvaERelerFotoEContatos() throws Exception {
        // Post com conteúdo bem acima do limite de descrição de item:
        // destacar na seção Publicações não pode quebrar o salvar.
        String longContent = "texto ".repeat(200);
        String body = "{\"title\": \"Post longo\", \"content\": \"" + longContent + "\", \"categoriesId\": []}";
        String response = mockMvc.perform(post("/posts")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        long postId = Long.parseLong(response);

        String json =
                """
                {"displayName": "Maria Dev",
                 "photoUrl": "https://example.com/foto.png",
                 "photoZoom": 1.8, "photoPositionX": 35.0,
                 "photoPositionY": 20.0, "photoSize": 90,
                 "sections": [
                   {"type": "POSTS", "title": "Publicações", "visible": true,
                    "sortOrder": 0, "items": [{"postId": %d, "sortOrder": 0}]},
                   {"type": "CONTACT", "title": "Contato", "visible": true,
                    "sortOrder": 1, "items": [
                      {"title": "GitHub", "linkUrl": "https://github.com/maria",
                       "sortOrder": 0, "icon": "github"}]}]}
                """
                        .formatted(postId);

        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").value("https://example.com/foto.png"))
                .andExpect(jsonPath("$.sections[0].items[0].postId").value((int) postId))
                .andExpect(jsonPath("$.sections[0].items[0].title").value("Post longo"))
                .andExpect(jsonPath("$.sections[1].items[0].linkUrl").value("https://github.com/maria"));

        // Salvar de novo sem tocar em nada não apaga foto nem contatos.
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").value("https://example.com/foto.png"))
                .andExpect(jsonPath("$.photoZoom").value(1.8))
                .andExpect(jsonPath("$.sections[0].items", hasSize(1)))
                .andExpect(jsonPath("$.sections[1].items[0].icon").value("github"))
                .andExpect(jsonPath("$.sections[1].items[0].linkUrl").value("https://github.com/maria"));
    }

    @Test
    void postTemplatesLegadoNaoSobrescrevePortfolioAlheio() throws Exception {
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk());

        // Endpoint legado removido: postar entidade com id da vítima
        // não pode fazer merge nem trocar o dono/seções dela.
        mockMvc.perform(post("/templates")
                        .cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id\":1,\"displayName\":\"Invadido\",\"sections\":[]}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/templates/1").cookie(otherUser.cookie())).andExpect(status().isNotFound());

        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Maria Dev"))
                .andExpect(jsonPath("$.sections", hasSize(3)));
    }

    @Test
    void blocosInternosEPresetProprioRoundTrip() throws Exception {
        String json =
                """
                {"displayName":"Maria","sections":[
                  {"type":"CUSTOM","title":"Montagem","visible":true,"sortOrder":0,"items":[
                    {"kind":"TEXT","title":"Bloco","description":"<p>Oi <strong>mundo</strong></p>","sortOrder":0},
                    {"kind":"CTA","title":"Chamar","linkUrl":"https://example.com","sortOrder":1},
                    {"kind":"DIVIDER","sortOrder":2}
                  ]}]}
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].items[0].kind").value("TEXT"))
                .andExpect(jsonPath("$.sections[0].items[1].kind").value("CTA"));

        String preset =
                """
                {"name":"Minha montagem","section":{"id":99,"type":"CUSTOM","title":"Montagem",
                 "visible":true,"items":[{"kind":"CARD","title":"Card","postId":42,"sortOrder":0}]}}
                """;
        String created = mockMvc.perform(post("/templates/me/presets")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(preset))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Minha montagem"))
                .andExpect(jsonPath("$.section.id").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String presetId = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(created)
                .get("publicId")
                .asText();

        mockMvc.perform(get("/templates/me/presets").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].section.items[0].kind").value("CARD"));
        // Preset é do dono: outro usuário não vê nem apaga.
        mockMvc.perform(get("/templates/me/presets").cookie(otherUser.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(delete("/templates/me/presets/" + presetId).cookie(otherUser.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/templates/me/presets/" + presetId).cookie(owner.cookie()))
                .andExpect(status().isNoContent());
    }

    @Test
    void navbarInvalidaEFonteInventadaSaoRejeitadas() throws Exception {
        // @Valid no PUT /templates/navbar: logoText acima do limite.
        mockMvc.perform(put("/templates/navbar")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"logoText\": \"12345678901234567\"}"))
                .andExpect(status().isUnprocessableEntity());
        // Fonte fora do catalogo do editor, na navbar e no portfolio.
        mockMvc.perform(put("/templates/navbar")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"linkFont\": \"Fonte Inventada\"}"))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                                "{\"displayName\": \"Maria\", \"headingFont\": \"Fonte Inventada\", \"sections\": []}"))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(
                        put("/templates/me")
                                .cookie(owner.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"displayName\": \"Maria\", \"bodyFont\": \"x; } body { display:none\", \"sections\": []}"))
                .andExpect(status().isUnprocessableEntity());
        // Fontes que so o editor da navbar oferece continuam aceitas.
        mockMvc.perform(put("/templates/navbar")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"logoText\": \"MD\", \"logoFont\": \"Ubuntu\", \"linkFont\": \"Source Code Pro\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void textoDeSecaoComHtmlPerigosoEhSanitizado() throws Exception {
        String json =
                """
                {"displayName": "Maria Dev", "sections": [
                  {"type": "ABOUT", "title": "Sobre", "visible": true, "sortOrder": 0,
                   "text": "rich:v1:<p>Oi</p><script>alert(1)</script><a href='javascript:alert(1)' onclick='alert(2)'>clique</a>",
                   "items": []}]}
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].text").value("rich:v1:<p>Oi</p>clique"));
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].text").value("rich:v1:<p>Oi</p>clique"));
    }

    @Test
    void portfolioAntigoComFonteForaDoCatalogoContinuaAbrindo() throws Exception {
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev")))
                .andExpect(status().isOk());
        // Simula registro antigo, salvo antes da allowlist.
        entityManager.flush();
        entityManager
                .createNativeQuery("update _template set heading_font = 'Fonte Antiga', body_font = 'Outra Antiga'")
                .executeUpdate();
        entityManager.clear();
        // Leitura nao quebra: o front cai no padrao (safeFont no theme).
        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headingFont").value("Fonte Antiga"));
        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bodyFont").value("Outra Antiga"));
    }
}
