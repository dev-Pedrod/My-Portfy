package com.myportfy.portfolio.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.media.application.ImageStorageService;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.util.Set;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;

/** Foto do portfólio reduzida na origem ao teto de 1600px (#1093). */
class PortfolioUploadsTest {

    private static byte[] png(int width, int height) throws Exception {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    private PortfolioUploads uploadsCapturando(ArgumentCaptor<InputStream> captor) {
        UserService userService = mock(UserService.class);
        CurrentUserProvider currentUser = mock(CurrentUserProvider.class);
        when(currentUser.principal()).thenReturn(new UserPrincipal(1L, "dono", Set.of()));
        when(currentUser.id()).thenReturn(1L);
        ImageStorageService storage = mock(ImageStorageService.class);
        when(storage.uploadFile(captor.capture(), anyString(), anyString()))
                .thenAnswer(invocation ->
                        URI.create("https://res.cloudinary.com/demo/image/upload/v1/myportfy/PORTFOLIO-x.png"));
        return new PortfolioUploads(userService, currentUser, storage);
    }

    @Test
    void fotoMaiorQue1600SobeReduzidaNaOrigem() throws Exception {
        ArgumentCaptor<InputStream> captor = ArgumentCaptor.forClass(InputStream.class);
        PortfolioUploads uploads = uploadsCapturando(captor);
        MockMultipartFile file = new MockMultipartFile("file", "capa.png", "image/png", png(2400, 1200));

        uploads.uploadPhoto(file);

        BufferedImage stored =
                ImageIO.read(new ByteArrayInputStream(captor.getValue().readAllBytes()));
        assertThat(stored.getWidth()).isEqualTo(1600);
        assertThat(stored.getHeight()).isEqualTo(800);
    }

    @Test
    void fotoDentroDoTetoSobeSemReencodar() throws Exception {
        ArgumentCaptor<InputStream> captor = ArgumentCaptor.forClass(InputStream.class);
        PortfolioUploads uploads = uploadsCapturando(captor);
        byte[] original = png(800, 400);
        MockMultipartFile file = new MockMultipartFile("file", "capa.png", "image/png", original);

        uploads.uploadPhoto(file);

        // A validação remove metadados antes da subida; o que se afirma
        // aqui é a dimensão preservada, sem redução nem ampliação.
        BufferedImage stored =
                ImageIO.read(new ByteArrayInputStream(captor.getValue().readAllBytes()));
        assertThat(stored.getWidth()).isEqualTo(800);
        assertThat(stored.getHeight()).isEqualTo(400);
    }
}
