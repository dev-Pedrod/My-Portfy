package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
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

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

class PortfolioLogoIntegrationTest extends IntegrationTestSupport {

    private LoginResult owner;

    @BeforeEach
    void setUp() throws Exception {
        owner = registerConfirmAndLogin("maria", "maria@example.com");
    }

    private byte[] pngBytes() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    @Test
    void uploadDeLogoSvgSanitizaAntesDeHospedar() throws Exception {
        when(imageStorageService.uploadFile(any(), anyString(), eq("image/svg+xml")))
                .thenReturn(URI.create("https://cdn.example.com/LOGO-x.svg"));
        String evil =
                """
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)">
                  <script>alert(1)</script>
                  <rect width="10" height="10" fill="#5CEBAE"/>
                </svg>""";
        MockMultipartFile file =
                new MockMultipartFile("file", "logo.svg", "image/svg+xml", evil.getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/templates/me/logo").file(file).cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").value("https://cdn.example.com/LOGO-x.svg"));

        ArgumentCaptor<InputStream> captor = ArgumentCaptor.forClass(InputStream.class);
        verify(imageStorageService).uploadFile(captor.capture(), anyString(), eq("image/svg+xml"));
        String hosted = new String(captor.getValue().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(hosted.toLowerCase())
                .doesNotContain("script")
                .doesNotContain("onload")
                .doesNotContain("alert");
        assertThat(hosted).contains("#5CEBAE");
    }

    @Test
    void uploadDeLogoRasterRetornaUrl() throws Exception {
        when(imageStorageService.uploadFile(any(), anyString(), eq("image/png")))
                .thenReturn(URI.create("https://cdn.example.com/LOGO-x.png"));
        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", pngBytes());
        mockMvc.perform(multipart("/templates/me/logo").file(file).cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").value("https://cdn.example.com/LOGO-x.png"));
    }

    @Test
    void uploadDeLogoInvalidoEhRejeitado() throws Exception {
        MockMultipartFile fakeSvg = new MockMultipartFile(
                "file", "logo.svg", "image/svg+xml", "nao e svg".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/templates/me/logo").file(fakeSvg).cookie(owner.cookie()))
                .andExpect(status().isBadRequest());

        MockMultipartFile gif = new MockMultipartFile("file", "logo.gif", "image/gif", pngBytes());
        mockMvc.perform(multipart("/templates/me/logo").file(gif).cookie(owner.cookie()))
                .andExpect(status().isBadRequest());

        MockMultipartFile semLogin = new MockMultipartFile("file", "logo.png", "image/png", pngBytes());
        mockMvc.perform(multipart("/templates/me/logo").file(semLogin)).andExpect(status().is4xxClientError());
    }

    @Test
    void logoImagemPersisteERemoveVoltandoAoTexto() throws Exception {
        String withLogo =
                """
                {
                  "displayName": "Maria Dev",
                  "logoText": "MD",
                  "logoImageUrl": "https://cdn.example.com/LOGO-x.svg",
                  "logoImageAlt": "Logo da Maria",
                  "logoImageHeight": 48,
                  "logoAlignment": "center",
                  "sections": []
                }
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(withLogo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").value("https://cdn.example.com/LOGO-x.svg"))
                .andExpect(jsonPath("$.logoImageAlt").value("Logo da Maria"))
                .andExpect(jsonPath("$.logoImageHeight").value(48))
                .andExpect(jsonPath("$.logoAlignment").value("center"));

        mockMvc.perform(get("/templates/by-username/maria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").value("https://cdn.example.com/LOGO-x.svg"));

        String withoutLogo =
                """
                { "displayName": "Maria Dev", "logoText": "MD", "sections": [] }
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(withoutLogo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoImageUrl").doesNotExist())
                .andExpect(jsonPath("$.logoText").value("MD"));
    }

    @Test
    void ajustesDeLogoForaDaFaixaSaoRejeitados() throws Exception {
        String bad =
                """
                { "displayName": "Maria Dev", "logoImageHeight": 200, "sections": [] }
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bad))
                .andExpect(status().isUnprocessableEntity());
    }
}
