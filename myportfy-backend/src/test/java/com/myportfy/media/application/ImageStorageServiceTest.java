package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.media.infrastructure.storage.CloudinaryImageStorageProvider;
import com.myportfy.media.infrastructure.storage.ImageStorageProvider;
import com.myportfy.media.infrastructure.storage.S3ImageStorageProvider;
import com.myportfy.shared.domain.FileException;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.URI;
import java.util.List;
import org.junit.jupiter.api.Test;

class ImageStorageServiceTest {

    private final CloudinaryImageStorageProvider cloudinary = mock(CloudinaryImageStorageProvider.class);
    private final S3ImageStorageProvider s3 = mock(S3ImageStorageProvider.class);
    private final InputStream image = new ByteArrayInputStream(new byte[] {1});

    private ImageStorageService selector(ImageStorageProvider... providers) {
        // Prioridades reais dos provedores, como o Spring entregaria.
        when(cloudinary.priority()).thenReturn(10);
        when(s3.priority()).thenReturn(20);
        return new ImageStorageService(
                List.of(providers),
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);
    }

    @Test
    void prefereMenorPrioridadeQuandoConfigurado() {
        when(cloudinary.isConfigured()).thenReturn(true);
        when(s3.isConfigured()).thenReturn(true);
        when(cloudinary.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://res.cloudinary.com/demo/image/upload/myportfy/POST-x.jpg"));

        // Lista fora de ordem de propósito: quem manda é a prioridade.
        URI uri = selector(s3, cloudinary).uploadFile(image, "POST-x", "image");

        assertThat(uri.getHost()).isEqualTo("res.cloudinary.com");
        verify(s3, never()).uploadFile(any(), anyString(), anyString());
    }

    @Test
    void caiParaProximoProvedorSemOPreferencial() {
        when(cloudinary.isConfigured()).thenReturn(false);
        when(s3.isConfigured()).thenReturn(true);
        when(s3.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://bucket.s3.amazonaws.com/POST-x"));

        URI uri = selector(cloudinary, s3).uploadFile(image, "POST-x", "image");

        assertThat(uri.getHost()).isEqualTo("bucket.s3.amazonaws.com");
        verify(cloudinary, never()).uploadFile(any(), anyString(), anyString());
    }

    @Test
    void semNenhumProvedorRetornaErroClaro() {
        when(cloudinary.isConfigured()).thenReturn(false);
        when(s3.isConfigured()).thenReturn(false);
        ImageStorageService selector = selector(cloudinary, s3);

        assertThat(selector.isConfigured()).isFalse();
        assertThatThrownBy(() -> selector.uploadFile(image, "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("não está configurado")
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    @Test
    void semProvedorRegistradoRetornaErroClaro() {
        ImageStorageService selector = new ImageStorageService(
                List.of(),
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                io.micrometer.tracing.Tracer.NOOP);

        assertThat(selector.isConfigured()).isFalse();
        assertThatThrownBy(() -> selector.uploadFile(image, "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    @Test
    void deleteRoteiaParaQuemReconheceAUrl() {
        when(cloudinary.owns(anyString()))
                .thenAnswer(invocation -> ((String) invocation.getArgument(0)).contains("res.cloudinary.com"));
        when(s3.owns(anyString()))
                .thenAnswer(invocation -> ((String) invocation.getArgument(0)).contains("amazonaws.com"));
        ImageStorageService selector = selector(cloudinary, s3);

        selector.deletePicture("https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg");
        selector.deletePicture("https://bucket.s3.amazonaws.com/POST-y");

        verify(cloudinary).deletePicture("https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg");
        verify(s3).deletePicture("https://bucket.s3.amazonaws.com/POST-y");
    }

    @Test
    void deleteSemDonoNaoApagaUrlExternaENuncaLanca() {
        when(cloudinary.isConfigured()).thenReturn(true);
        ImageStorageService selector = selector(cloudinary, s3);

        // URL que nenhum provedor reconhece (externa/preset) é intocável.
        selector.deletePicture("https://exemplo.com/POST-z.jpg");
        selector.deletePicture(null);
        selector.deletePicture("  ");
        verify(cloudinary, never()).deletePicture(anyString());

        // Chave legada sem URL ainda cai no provedor ativo.
        selector.deletePicture("POST-legado");
        verify(cloudinary).deletePicture("POST-legado");
    }

    /**
     * Plug-and-play de verdade: um provedor que não existia quando o
     * seletor foi escrito entra só pela lista (como o Spring faria com
     * um novo @Component), sem alterar ImageStorageService.
     */
    @Test
    void provedorNovoEntraSemAlterarOSeletor() {
        ImageStorageProvider novoProvedor = new ImageStorageProvider() {
            @Override
            public String name() {
                return "novo";
            }

            @Override
            public int priority() {
                return 5;
            }

            @Override
            public boolean isConfigured() {
                return true;
            }

            @Override
            public boolean owns(String urlOrKey) {
                return urlOrKey != null && urlOrKey.contains("novo.example");
            }

            @Override
            public URI uploadFile(InputStream is, String fileName, String contentType) {
                return URI.create("https://novo.example/" + fileName);
            }

            @Override
            public void deletePicture(String urlOrKey) {}
        };
        when(cloudinary.isConfigured()).thenReturn(true);

        URI uri = selector(cloudinary, novoProvedor).uploadFile(image, "POST-x", "image");

        assertThat(uri.getHost()).isEqualTo("novo.example");
        verify(cloudinary, never()).uploadFile(any(), anyString(), anyString());
    }
}
