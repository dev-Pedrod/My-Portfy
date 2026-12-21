package com.myportfy.integration;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.transaction.TestTransaction;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Troca de imagem exclui a anterior do provedor depois do commit,
 * nunca apaga URL ainda referenciada e falha de exclusão não quebra
 * a troca (#282).
 */
class ImageCleanupIntegrationTest extends IntegrationTestSupport {

    private MockMultipartFile png() throws Exception {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());
    }

    private void uploadPicture(LoginResult login, String url) throws Exception {
        when(imageStorageService.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create(url));
        mockMvc.perform(multipart("/users/picture").file(png()).cookie(login.cookie()))
                .andExpect(status().isCreated());
    }

    @Test
    void trocarFotoExcluiAnteriorAposCommit() throws Exception {
        LoginResult login = registerConfirmAndLogin("limpeza1", "limpeza1@example.com");
        uploadPicture(login, "https://res.cloudinary.com/demo/image/upload/USER-antiga.jpg");
        uploadPicture(login, "https://res.cloudinary.com/demo/image/upload/USER-nova.jpg");

        // Antes do commit nada é apagado: rollback manteria a antiga.
        verify(imageStorageService, never()).deletePicture(anyString());

        TestTransaction.flagForCommit();
        TestTransaction.end();

        verify(imageStorageService)
                .deletePicture("https://res.cloudinary.com/demo/image/upload/USER-antiga.jpg");
        verify(imageStorageService, never())
                .deletePicture("https://res.cloudinary.com/demo/image/upload/USER-nova.jpg");
    }

    @Test
    void imagemCompartilhadaNaoEhExcluida() throws Exception {
        LoginResult login = registerConfirmAndLogin("limpeza2", "limpeza2@example.com");
        LoginResult other = registerConfirmAndLogin("limpeza3", "limpeza3@example.com");
        String shared = "https://res.cloudinary.com/demo/image/upload/USER-compartilhada.jpg";
        uploadPicture(login, shared);
        // Outro registro referencia a mesma URL.
        var otherUser = userRepository.findByUsernameIgnoreCase("limpeza3");
        otherUser.setProfilePictureURL(shared);
        userRepository.saveAndFlush(otherUser);

        uploadPicture(login, "https://res.cloudinary.com/demo/image/upload/USER-nova2.jpg");
        TestTransaction.flagForCommit();
        TestTransaction.end();

        verify(imageStorageService, never()).deletePicture(shared);
    }

    @Test
    void falhaNaExclusaoNaoQuebraTroca() throws Exception {
        LoginResult login = registerConfirmAndLogin("limpeza4", "limpeza4@example.com");
        uploadPicture(login, "https://res.cloudinary.com/demo/image/upload/USER-antiga4.jpg");
        doThrow(new RuntimeException("provedor fora"))
                .when(imageStorageService).deletePicture(anyString());

        uploadPicture(login, "https://res.cloudinary.com/demo/image/upload/USER-nova4.jpg");
        TestTransaction.flagForCommit();
        TestTransaction.end();
        // Chegar aqui sem exceção já prova o best-effort.
    }
}
