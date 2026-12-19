package com.myportfy.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PortfolioPhotoIntegrationTest extends IntegrationTestSupport {

    private LoginResult owner;

    @BeforeEach
    void setUp() throws Exception {
        owner = registerConfirmAndLogin("maria", "maria@example.com");
    }

    private String portfolioJson(String photoFields) {
        return """
                {
                  "displayName": "Maria Dev",
                  "photoUrl": "https://example.com/foto.png",
                  %s
                  "sections": []
                }
                """.formatted(photoFields);
    }

    private byte[] pngBytes() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    @Test
    void ajustesDeFotoSaoPersistidosERelidos() throws Exception {
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson(
                                "\"photoZoom\": 1.8, \"photoPositionX\": 35.5,"
                                        + " \"photoPositionY\": 20.0, \"photoSize\": 90,")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoZoom").value(1.8))
                .andExpect(jsonPath("$.photoPositionX").value(35.5))
                .andExpect(jsonPath("$.photoPositionY").value(20.0))
                .andExpect(jsonPath("$.photoSize").value(90));

        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoZoom").value(1.8))
                .andExpect(jsonPath("$.photoSize").value(90));
    }

    @Test
    void semAjusteCamposFicamNulos() throws Exception {
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoZoom").doesNotExist())
                .andExpect(jsonPath("$.photoPositionX").doesNotExist())
                .andExpect(jsonPath("$.photoSize").doesNotExist());
    }

    @Test
    void ajusteForaDaFaixaEhRejeitado() throws Exception {
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("\"photoZoom\": 9.0,")))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("\"photoPositionX\": 140.0,")))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(put("/templates/me").cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("\"photoSize\": 10,")))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void uploadDeFotoRetornaUrlSemSalvarNoPortfolio() throws Exception {
        when(imageStorageService.uploadFile(any(), anyString(), eq("image/png")))
                .thenReturn(URI.create("https://cdn.example.com/PORTFOLIO-foto.png"));

        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.png", "image/png", pngBytes());

        mockMvc.perform(multipart("/templates/me/photo").file(file).cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl")
                        .value("https://cdn.example.com/PORTFOLIO-foto.png"));
        verify(imageStorageService).uploadFile(any(), anyString(), eq("image/png"));

        // O upload nao salva sozinho: a foto publica so muda no PUT.
        mockMvc.perform(get("/templates/me").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photoUrl").doesNotExist());
    }

    @Test
    void uploadInvalidoEhRejeitado() throws Exception {
        MockMultipartFile fake = new MockMultipartFile(
                "file", "foto.png", "image/png",
                "isto nao e uma imagem".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/templates/me/photo").file(fake).cookie(owner.cookie()))
                .andExpect(status().isBadRequest());

        MockMultipartFile gif = new MockMultipartFile(
                "file", "foto.gif", "image/gif", pngBytes());
        mockMvc.perform(multipart("/templates/me/photo").file(gif).cookie(owner.cookie()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void uploadSemLoginEhRejeitado() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.png", "image/png", pngBytes());
        mockMvc.perform(multipart("/templates/me/photo").file(file))
                .andExpect(status().is4xxClientError());
    }
}
