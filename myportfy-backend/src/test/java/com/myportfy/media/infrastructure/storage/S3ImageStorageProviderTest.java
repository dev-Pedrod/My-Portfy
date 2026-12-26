package com.myportfy.media.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.myportfy.media.infrastructure.S3Properties;
import com.myportfy.shared.domain.FileException;
import java.io.ByteArrayInputStream;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.s3.S3Client;

class S3ImageStorageProviderTest {

    @Test
    void bucketAusenteRetornaErroClaroDeNaoConfigurado() {
        S3ImageStorageProvider service =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("", "us-east-1"));

        assertThatThrownBy(() -> service.uploadFile(new ByteArrayInputStream(new byte[] {1}), "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("não está configurado")
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    // Regressão da #748: a régua de validação é a URL exata do nosso
    // bucket — bucket de terceiros no mesmo amazonaws.com não passa.
    @Test
    void ownsUploadedUrlSoAceitaUrlDoProprioBucket() {
        S3ImageStorageProvider configured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("meu-bucket", "sa-east-1"));
        S3ImageStorageProvider unconfigured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("", "sa-east-1"));

        assertThat(configured.ownsUploadedUrl("https://meu-bucket.s3.sa-east-1.amazonaws.com/comments/foto.jpg"))
                .isTrue();
        assertThat(configured.ownsUploadedUrl("https://meu-bucket.s3.amazonaws.com/comments/foto.jpg"))
                .isTrue();
        assertThat(configured.ownsUploadedUrl("https://bucket-alheio.s3.sa-east-1.amazonaws.com/pixel.png"))
                .isFalse();
        assertThat(configured.ownsUploadedUrl("http://meu-bucket.s3.sa-east-1.amazonaws.com/comments/foto.jpg"))
                .isFalse();
        assertThat(configured.ownsUploadedUrl("https://tracker.example.com/pixel.png"))
                .isFalse();
        assertThat(unconfigured.ownsUploadedUrl("https://meu-bucket.s3.sa-east-1.amazonaws.com/comments/foto.jpg"))
                .isFalse();
        assertThat(configured.ownsUploadedUrl(null)).isFalse();
    }

    @Test
    void ownsReconheceUrlDoS3EChaveLegadaQuandoConfigurado() {
        S3ImageStorageProvider configured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("bucket", "us-east-1"));
        S3ImageStorageProvider unconfigured =
                new S3ImageStorageProvider(mock(S3Client.class), new S3Properties("", "us-east-1"));

        assertThat(configured.owns("https://bucket.s3.amazonaws.com/POST-x")).isTrue();
        assertThat(configured.owns("POST-legado")).isTrue();
        assertThat(configured.owns("https://res.cloudinary.com/demo/image/upload/v1/myportfy/POST-x.jpg"))
                .isFalse();
        assertThat(unconfigured.owns("POST-legado")).isFalse();
        assertThat(configured.owns(null)).isFalse();
    }
}
