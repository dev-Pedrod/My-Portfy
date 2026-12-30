package com.myportfy.portfolio.api.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma do portfólio (#927): o editor e a página
 * pública compartilham o mesmo DTO e o mesmo contrato — a fixture
 * salva o tema completo e seções com itens (incl. uma de publicações
 * com post destacado) e afirma a forma nas duas leituras. Preset,
 * lista de presets, upload de foto e upload de logo têm contratos
 * próprios. Ver
 * {@link ResponseContract}.
 */
class PortfolioResponseContractTest extends IntegrationTestSupport {

    private String portfolioCompleto(String postId) {
        return """
                {
                  "displayName": "Maria Dev",
                  "headline": "Headline completa",
                  "bio": "Bio completa",
                  "photoUrl": "https://example.com/foto.png",
                  "accentColor": "#5CEBAE",
                  "headingFont": "Montserrat",
                  "bodyFont": "Open Sans",
                  "backgroundColor": "#FCFCFC",
                  "textColor": "#2F2E41",
                  "headingColor": "#101522",
                  "buttonColor": "#5CEBAE",
                  "buttonTextColor": "#101522",
                  "logoColor": "#5CEBAE",
                  "logoText": "MD",
                  "logoImageUrl": "https://example.com/logo.png",
                  "logoImageAlt": "Logo da Maria",
                  "logoImageHeight": 48,
                  "logoAlignment": "center",
                  "ctaText": "Fale comigo",
                  "navProjectsLabel": "Projetos",
                  "navPostsLabel": "Publicações",
                  "navAboutLabel": "Sobre",
                  "navContactLabel": "Contato",
                  "showNavbar": true,
                  "heroAlignment": "center",
                  "containerWidth": "wide",
                  "sectionSpacing": "spacious",
                  "borderRadius": "rounded",
                  "buttonStyle": "solid",
                  "photoZoom": 1.5,
                  "photoPositionX": 50.0,
                  "photoPositionY": 20.0,
                  "photoSize": 120,
                  "photoShape": "circle",
                  "photoRotation": 0.0,
                  "sections": [
                    {"type": "PROJECTS", "title": "Projetos", "text": "Meus projetos", "visible": true,
                     "itemLayout": "cards", "itemBackgroundColor": "#101522",
                     "itemTextColor": "#FCFCFC", "itemBorderColor": "#5CEBAE",
                     "itemSize": "large", "itemSpacing": "spacious",
                     "socialDisplay": "icon-text",
                     "textAlignment": "justify", "titleAlignment": "right",
                     "titleWidthPercent": 55, "textWidthPercent": 70,
                     "items": [{"title": "Projeto X", "subtitle": "2026", "description": "Descricao X",
                                "imageUrl": "https://cdn.example.com/card.webp",
                                "linkUrl": "https://example.com/projeto", "icon": "github", "kind": "CARD",
                                "imageFocusX": 0.5, "imageFocusY": 0.4, "imageScale": 1.2}]},
                    {"type": "POSTS", "title": "Publicações", "visible": true,
                     "items": [{"postPublicId": "%s"}]}
                  ]
                }
                """
                .formatted(postId);
    }

    @Test
    void portfolioDoEditorEDaPaginaPublica() throws Exception {
        LoginResult dona = registerConfirmAndLogin("c927dona", "c927dona@example.com");
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(dona.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post destacado\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();

        MvcResult salvo = mockMvc.perform(put("/templates/me")
                        .cookie(dona.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioCompleto(postId)))
                .andExpect(status().isOk())
                .andReturn();
        ResponseContract.assertShape("portfolio", salvo);

        MvcResult publico = mockMvc.perform(get("/templates/by-username/c927dona"))
                .andExpect(status().isOk())
                .andReturn();
        ResponseContract.assertShape("portfolio", publico);
    }

    @Test
    void presetDeSecao() throws Exception {
        LoginResult dona = registerConfirmAndLogin("c927dona", "c927dona@example.com");

        MvcResult result = mockMvc.perform(post("/templates/me/presets")
                        .cookie(dona.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Meu preset\",\"section\":{\"type\":\"PROJECTS\","
                                + "\"title\":\"Projetos\",\"visible\":true,"
                                + "\"items\":[{\"title\":\"Item do preset\"}]}}"))
                .andExpect(status().isCreated())
                .andReturn();

        ResponseContract.assertShape("portfolio-preset", result);
    }

    // Contrato da lista de presets (#1135): a leitura tinha consumidor
    // no front (getMyPresets) mas só a resposta do POST era afirmada,
    // sem guarda sobre a forma da lista.
    @Test
    void listaDePresets() throws Exception {
        LoginResult dona = registerConfirmAndLogin("c927dona", "c927dona@example.com");
        mockMvc.perform(post("/templates/me/presets")
                        .cookie(dona.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Meu preset\",\"section\":{\"type\":\"PROJECTS\","
                                + "\"title\":\"Projetos\",\"visible\":true,"
                                + "\"items\":[{\"title\":\"Item do preset\"}]}}"))
                .andExpect(status().isCreated());

        MvcResult result = mockMvc.perform(get("/templates/me/presets").cookie(dona.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("portfolio-preset-list", result);
    }

    @Test
    void uploadDeFotoDoPortfolio() throws Exception {
        LoginResult dona = registerConfirmAndLogin("c927dona", "c927dona@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), eq("image/png")))
                .thenReturn(URI.create("https://img.example/portfolio-c927.png"));
        MockMultipartFile file = new MockMultipartFile("file", "foto.png", "image/png", pngBytes());

        MvcResult result = mockMvc.perform(
                        multipart("/templates/me/photo").file(file).cookie(dona.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("portfolio-photo-upload", result);
    }

    // Contrato do upload de logo (#1123): a resposta tinha consumidor
    // no front (uploadPortfolioLogo) mas nenhuma guarda de forma.
    @Test
    void uploadDeLogoDoPortfolio() throws Exception {
        LoginResult dona = registerConfirmAndLogin("c927dona", "c927dona@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), eq("image/png")))
                .thenReturn(URI.create("https://img.example/logo-c927.png"));
        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", pngBytes());

        MvcResult result = mockMvc.perform(
                        multipart("/templates/me/logo").file(file).cookie(dona.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("portfolio-logo-upload", result);
    }

    private byte[] pngBytes() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }
}
