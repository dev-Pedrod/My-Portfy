package com.myportfy.services;

import com.myportfy.services.exceptions.FileException;
import com.myportfy.services.serviceImpl.S3ServiceImpl;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.s3.S3Client;

import java.io.ByteArrayInputStream;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

class S3ServiceImplTest {

    @Test
    void bucketAusenteRetornaErroClaroDeNaoConfigurado() {
        S3ServiceImpl service = new S3ServiceImpl(mock(S3Client.class), "");

        assertThatThrownBy(() -> service.uploadFile(
                new ByteArrayInputStream(new byte[]{1}), "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("não está configurado")
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }
}
