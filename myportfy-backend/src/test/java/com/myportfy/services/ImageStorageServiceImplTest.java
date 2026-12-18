package com.myportfy.services;

import com.myportfy.services.exceptions.FileException;
import com.myportfy.services.serviceImpl.CloudinaryServiceImpl;
import com.myportfy.services.serviceImpl.ImageStorageServiceImpl;
import com.myportfy.services.serviceImpl.S3ServiceImpl;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.URI;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ImageStorageServiceImplTest {

    private final CloudinaryServiceImpl cloudinary = mock(CloudinaryServiceImpl.class);
    private final S3ServiceImpl s3 = mock(S3ServiceImpl.class);
    private final ImageStorageServiceImpl selector =
            new ImageStorageServiceImpl(cloudinary, s3);
    private final InputStream image = new ByteArrayInputStream(new byte[]{1});

    @Test
    void prefereCloudinaryQuandoConfigurado() {
        when(cloudinary.isConfigured()).thenReturn(true);
        when(s3.isConfigured()).thenReturn(true);
        when(cloudinary.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://res.cloudinary.com/demo/image/upload/myportfy/POST-x.jpg"));

        URI uri = selector.uploadFile(image, "POST-x", "image");

        assertThat(uri.getHost()).isEqualTo("res.cloudinary.com");
        verify(s3, never()).uploadFile(any(), anyString(), anyString());
    }

    @Test
    void caiParaS3SemCloudinary() {
        when(cloudinary.isConfigured()).thenReturn(false);
        when(s3.isConfigured()).thenReturn(true);
        when(s3.uploadFile(any(), anyString(), anyString()))
                .thenReturn(URI.create("https://bucket.s3.amazonaws.com/POST-x"));

        URI uri = selector.uploadFile(image, "POST-x", "image");

        assertThat(uri.getHost()).isEqualTo("bucket.s3.amazonaws.com");
        verify(cloudinary, never()).uploadFile(any(), anyString(), anyString());
    }

    @Test
    void semNenhumProvedorRetornaErroClaro() {
        when(cloudinary.isConfigured()).thenReturn(false);
        when(s3.isConfigured()).thenReturn(false);

        assertThat(selector.isConfigured()).isFalse();
        assertThatThrownBy(() -> selector.uploadFile(image, "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("não está configurado")
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    @Test
    void deleteRoteiaPelaUrlSalva() {
        when(s3.isConfigured()).thenReturn(true);

        selector.deletePicture(
                "https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg");
        selector.deletePicture("https://bucket.s3.amazonaws.com/POST-y");

        verify(cloudinary).deletePicture(
                "https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg");
        verify(s3).deletePicture("https://bucket.s3.amazonaws.com/POST-y");
    }
}
