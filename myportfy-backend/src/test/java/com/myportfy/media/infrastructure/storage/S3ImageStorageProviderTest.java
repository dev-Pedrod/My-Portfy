package com.myportfy.media.infrastructure.storage;
import com.myportfy.media.infrastructure.storage.S3ImageStorageProvider;

import com.myportfy.media.infrastructure.S3Properties;
import com.myportfy.shared.domain.FileException;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.s3.S3Client;

import java.io.ByteArrayInputStream;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class S3ImageStorageProviderTest {

    @Test
    void bucketAusenteRetornaErroClaroDeNaoConfigurado() {
        S3ImageStorageProvider service = new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("", "us-east-1"));

        assertThatThrownBy(() -> service.uploadFile(
                new ByteArrayInputStream(new byte[]{1}), "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("não está configurado")
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    @Test
    void ownsReconheceUrlDoS3EChaveLegadaQuandoConfigurado() {
        S3ImageStorageProvider configured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("bucket", "us-east-1"));
        S3ImageStorageProvider unconfigured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("", "us-east-1"));

        assertThat(configured.owns("https://bucket.s3.amazonaws.com/POST-x")).isTrue();
        assertThat(configured.owns("POST-legado")).isTrue();
        assertThat(configured.owns(
                "https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg")).isFalse();
        assertThat(unconfigured.owns("POST-legado")).isFalse();
        assertThat(configured.owns(null)).isFalse();
    }
}
