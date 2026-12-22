package com.myportfy.media.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.myportfy.media.infrastructure.CloudinaryProperties;
import com.myportfy.shared.domain.FileException;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class CloudinaryImageStorageProviderTest {

    private CloudinaryImageStorageProvider service(RestClient.Builder builder) {
        return new CloudinaryImageStorageProvider(
                builder.build(),
                new CloudinaryProperties("demo-cloud", "123456", "test-secret", "https://api.cloudinary.com/v1_1"));
    }

    @Test
    void assinaturaSegueVetorConhecido() {
        // SHA-1 de "folder=myportfy&public_id=POST-123&timestamp=1700000000"
        // + "test-secret" (parâmetros ordenados alfabeticamente).
        String signature = CloudinaryImageStorageProvider.signature(
                Map.of(
                        "timestamp", "1700000000",
                        "public_id", "POST-123",
                        "folder", "myportfy"),
                "test-secret");

        assertThat(signature).isEqualTo("fcb2938c0fb8b2970925c7a37c303aab4be66067");
    }

    @Test
    void isConfiguredExigeAsTresCredenciais() {
        RestClient.Builder builder = RestClient.builder();
        assertThat(service(builder).isConfigured()).isTrue();
        assertThat(new CloudinaryImageStorageProvider(
                                builder.build(), new CloudinaryProperties("", "k", "s", "https://x"))
                        .isConfigured())
                .isFalse();
        assertThat(new CloudinaryImageStorageProvider(
                                builder.build(), new CloudinaryProperties("c", "", "s", "https://x"))
                        .isConfigured())
                .isFalse();
        assertThat(new CloudinaryImageStorageProvider(
                                builder.build(), new CloudinaryProperties("c", "k", " ", "https://x"))
                        .isConfigured())
                .isFalse();
    }

    @Test
    void uploadAssinadoRetornaSecureUrlComTransformacao() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.cloudinary.com/v1_1/demo-cloud/image/upload"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().string(containsString("folder=myportfy")))
                .andExpect(content().string(containsString("public_id=POST-abc")))
                .andExpect(content().string(containsString("api_key=123456")))
                .andExpect(content().string(containsString("signature=")))
                .andExpect(content().string(containsString("file=data%3Aimage%2Fjpeg%3Bbase64")))
                .andRespond(withSuccess(
                        "{\"secure_url\":\"https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/myportfy/POST-abc.jpg\"}",
                        MediaType.APPLICATION_JSON));

        URI uri = service(builder).uploadFile(new ByteArrayInputStream(new byte[] {1, 2, 3}), "POST-abc.jpg", "image");

        assertThat(uri.toString())
                .isEqualTo("https://res.cloudinary.com/demo-cloud/image/upload/"
                        + "f_auto,q_auto,w_1600,c_limit/v1700000000/myportfy/POST-abc.jpg");
        server.verify();
    }

    @Test
    void uploadSemConfigRetornaErroClaro() {
        CloudinaryImageStorageProvider service = new CloudinaryImageStorageProvider(
                RestClient.builder().build(), new CloudinaryProperties("", "", "", "https://api.cloudinary.com/v1_1"));

        assertThatThrownBy(() -> service.uploadFile(new ByteArrayInputStream(new byte[] {1}), "POST-x", "image"))
                .isInstanceOf(FileException.class)
                .extracting("code")
                .isEqualTo(FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    @Test
    void uploadAcimaDe5MbEhRejeitadoAntesDaRede() {
        byte[] big = new byte[5 * 1024 * 1024 + 1];

        assertThatThrownBy(() ->
                        service(RestClient.builder()).uploadFile(new ByteArrayInputStream(big), "POST-x", "image/jpeg"))
                .isInstanceOf(FileException.class)
                .hasMessageContaining("5MB");
    }

    @Test
    void extractPublicIdPulaTransformacaoEVersao() {
        assertThat(
                        CloudinaryImageStorageProvider.extractPublicId(
                                "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1600,c_limit/v123/myportfy/POST-x.jpg"))
                .isEqualTo("myportfy/POST-x");
        assertThat(CloudinaryImageStorageProvider.extractPublicId(
                        "https://res.cloudinary.com/demo/image/upload/v123/myportfy/USER-y.png"))
                .isEqualTo("myportfy/USER-y");
        assertThat(CloudinaryImageStorageProvider.extractPublicId("POST-legado"))
                .isEqualTo("myportfy/POST-legado");
        assertThat(CloudinaryImageStorageProvider.extractPublicId(null)).isNull();
    }

    @Test
    void ownsExigeHostECloudExatos() {
        CloudinaryImageStorageProvider service = service(RestClient.builder());
        assertThat(service.owns("https://res.cloudinary.com/demo-cloud/image/upload/v1/myportfy/POST-x.jpg"))
                .isTrue();
        assertThat(service.owns(
                        "https://evil.example/res.cloudinary.com/demo-cloud/image/upload/v1/myportfy/POST-x.jpg"))
                .isFalse();
        assertThat(service.owns("https://res.cloudinary.com/outra-cloud/image/upload/v1/myportfy/POST-x.jpg"))
                .isFalse();
        assertThat(service.owns(null)).isFalse();
    }

    @Test
    void deleteForaDaPastaDoAppNaoChamaApi() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        // Nenhuma expectativa registrada: qualquer chamada falharia.

        assertThatCode(() -> service(builder)
                        .deletePicture("https://res.cloudinary.com/demo-cloud/image/upload/v1/outra-pasta/POST-x.jpg"))
                .doesNotThrowAnyException();
        server.verify();
    }

    @Test
    void deleteEhToleranteAFalhaDaApi() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.cloudinary.com/v1_1/demo-cloud/image/destroy"))
                .andExpect(content().string(containsString("public_id=myportfy%2FPOST-x")))
                .andRespond(withServerError());

        assertThatCode(
                        () -> service(builder)
                                .deletePicture(
                                        "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,w_1600,c_limit/v1/myportfy/POST-x.jpg"))
                .doesNotThrowAnyException();
        server.verify();
    }
}
