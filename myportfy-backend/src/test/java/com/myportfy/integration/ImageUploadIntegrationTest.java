package com.myportfy.integration;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ImageUploadIntegrationTest extends IntegrationTestSupport {

    private byte[] pngBytes() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    @Test
    void uploadDePngValidoEhAceito() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://my-portfy.s3.amazonaws.com/USER-teste"));

        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.png", "image/png", pngBytes());

        mockMvc.perform(multipart("/users/picture").file(file).cookie(login.cookie()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.profilePictureURL")
                        .value("https://my-portfy.s3.amazonaws.com/USER-teste"));

        // A foto nova aparece no perfil sem relogar.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profilePictureURL")
                        .value("https://my-portfy.s3.amazonaws.com/USER-teste"));
    }

    @Test
    void removerFotoVoltaParaAvatarPadrao() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://my-portfy.s3.amazonaws.com/USER-teste"));

        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.png", "image/png", pngBytes());
        mockMvc.perform(multipart("/users/picture").file(file).cookie(login.cookie()))
                .andExpect(status().isCreated());

        mockMvc.perform(delete("/users/delete-profile-picture").cookie(login.cookie()))
                .andExpect(status().isNoContent());

        // Sem foto gravada, o front resolve o avatar padrão pelo gênero.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profilePictureURL").doesNotExist());
    }

    @Test
    void uploadInvalidoMantemFotoAnterior() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://my-portfy.s3.amazonaws.com/USER-teste"));

        MockMultipartFile valida = new MockMultipartFile(
                "file", "foto.png", "image/png", pngBytes());
        mockMvc.perform(multipart("/users/picture").file(valida).cookie(login.cookie()))
                .andExpect(status().isCreated());

        MockMultipartFile invalida = new MockMultipartFile(
                "file", "foto.png", "image/png",
                "isto nao e uma imagem".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/users/picture").file(invalida).cookie(login.cookie()))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profilePictureURL")
                        .value("https://my-portfy.s3.amazonaws.com/USER-teste"));
    }

    @Test
    void uploadComConteudoFalsoEhRejeitado() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        // Texto disfarcado de PNG: extensao e content-type dizem png,
        // mas os magic bytes nao correspondem.
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.png", "image/png",
                "isto nao e uma imagem".getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/users/picture").file(file).cookie(login.cookie()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void uploadComContentTypeNaoPermitidoEhRejeitado() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.gif", "image/gif", pngBytes());

        mockMvc.perform(multipart("/users/picture").file(file).cookie(login.cookie()))
                .andExpect(status().isBadRequest());
    }
}
