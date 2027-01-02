package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class ImageCleanupServiceTest {

    @Test
    void assetKeyIgnoraTransformacaoVersaoQueryEExtensao() {
        assertThat(ImageCleanupService.assetKey(
                        "https://res.cloudinary.com/demo/image/upload/w_100/v999/myportfy/POST-abc.png?x=1"))
                .isEqualTo("POST-abc");
        assertThat(ImageCleanupService.assetKey(
                        "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/myportfy/POST-abc.jpg"))
                .isEqualTo("POST-abc");
    }

    // Regressão da #304 — coberto por este teste (auditoria #734).
    @Test
    void urlMutadaDeImagemReferenciadaNaoApaga() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        ImageStorageService storage = mock(ImageStorageService.class);
        // Referência encontrada pela chave do asset, mesmo com a URL
        // mutada (outra transformação/versão/extensão).
        when(jdbc.queryForObject(
                        any(String.class), eq(Boolean.class), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(true);

        new ImageCleanupService(jdbc, storage)
                .deleteIfUnreferenced(
                        "https://res.cloudinary.com/demo/image/upload/w_100/v999/myportfy/POST-abc.png?x=1");

        verify(storage, never()).deletePicture(any());
    }

    @Test
    void imagemSemReferenciaContinuaSendoApagada() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        ImageStorageService storage = mock(ImageStorageService.class);
        when(jdbc.queryForObject(
                        any(String.class), eq(Boolean.class), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(false);
        String url = "https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-abc.jpg";

        new ImageCleanupService(jdbc, storage).deleteIfUnreferenced(url);

        verify(storage).deletePicture(url);
    }
}
