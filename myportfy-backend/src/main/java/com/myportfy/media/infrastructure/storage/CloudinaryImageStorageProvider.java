package com.myportfy.media.infrastructure.storage;

import com.myportfy.media.infrastructure.CloudinaryProperties;
import com.myportfy.shared.domain.FileException;
import java.io.InputStream;
import java.net.URI;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Provedor Cloudinary de imagens: upload (plano free) pela API HTTP assinada,
 * sem SDK: POST multipart/form em
 * {@code https://api.cloudinary.com/v1_1/{cloud}/image/upload}.
 *
 * A assinatura é o SHA-1 dos parâmetros ordenados alfabeticamente
 * ({@code chave=valor} unidos por {@code &}) concatenados com o
 * api_secret — o segredo nunca sai do servidor nem vai no corpo.
 *
 * A URL salva já leva a transformação de entrega
 * {@code f_auto,q_auto,w_1600,c_limit}: formato/qualidade automáticos e
 * largura máxima de 1600px, o que economiza banda e créditos do plano
 * free (a imagem original continua guardada sem alteração).
 */
@Component
@Slf4j
public class CloudinaryImageStorageProvider implements ImageStorageProvider {

    static final String FOLDER = "myportfy";
    static final String DELIVERY_TRANSFORMATION = "f_auto,q_auto,w_1600,c_limit";

    private final RestClient restClient;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;

    public CloudinaryImageStorageProvider(
            @Qualifier("uploadRestClient") RestClient restClient, CloudinaryProperties cloudinary) {
        this.restClient = restClient.mutate().baseUrl(cloudinary.baseUrl()).build();
        this.cloudName = cloudinary.cloudName();
        this.apiKey = cloudinary.apiKey();
        this.apiSecret = cloudinary.apiSecret();
    }

    @Override
    public String name() {
        return "cloudinary";
    }

    /** Preferencial: plano free com entrega otimizada. */
    @Override
    public int priority() {
        return 10;
    }

    @Override
    public boolean isConfigured() {
        return StringUtils.hasText(cloudName) && StringUtils.hasText(apiKey) && StringUtils.hasText(apiSecret);
    }

    @Override
    public URI uploadFile(InputStream is, String fileName, String contentType) {
        if (!isConfigured()) {
            throw new FileException(
                    "Upload de imagens não está configurado no servidor "
                            + "(CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET ausentes).",
                    FileException.IMAGE_STORAGE_NOT_CONFIGURED);
        }
        byte[] bytes = ImageBytes.readValidated(is);

        String publicId = CloudinaryUrls.stripExtension(fileName);
        String timestamp = String.valueOf(Instant.now().getEpochSecond());
        Map<String, String> signedParams = Map.of(
                "folder", FOLDER,
                "public_id", publicId,
                "timestamp", timestamp);

        // As imagens chegam processadas em JPG; contentType pode vir
        // genérico ("image"), então só usa se for um mime de verdade.
        String mime = contentType != null && contentType.startsWith("image/") ? contentType : "image/jpeg";
        String dataUri = "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(bytes);

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("file", dataUri);
        form.add("folder", FOLDER);
        form.add("public_id", publicId);
        form.add("timestamp", timestamp);
        form.add("api_key", apiKey);
        form.add("signature", CloudinaryUrls.signature(signedParams, apiSecret));

        try {
            log.info("Upload started for file: {} (Cloudinary)", fileName);
            UploadResponse response = restClient
                    .post()
                    .uri("/{cloud}/image/upload", cloudName)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(UploadResponse.class);
            if (response == null || !StringUtils.hasText(response.secureUrl())) {
                throw new FileException("Erro ao enviar arquivo para o Cloudinary.");
            }
            log.info("Upload completed for object: {} (Cloudinary)", fileName);
            return URI.create(CloudinaryUrls.withDeliveryTransformation(response.secureUrl()));
        } catch (FileException e) {
            throw e;
        } catch (RestClientResponseException e) {
            // Sem segredos no log: só status e corpo de erro da API.
            log.error(
                    "Cloudinary rejected upload of {}: status {} body {}",
                    fileName,
                    e.getStatusCode(),
                    e.getResponseBodyAsString());
            throw new FileException("Erro ao enviar arquivo para o Cloudinary.");
        } catch (Exception e) {
            log.error("Erro no upload para o Cloudinary: {}", fileName, e);
            throw new FileException("Erro ao enviar arquivo para o Cloudinary.");
        }
    }

    @Override
    public boolean owns(String urlOrKey) {
        // Host e cloud exatos: "res.cloudinary.com" como substring de
        // outra URL (ex.: evil.example/res.cloudinary.com/...) não é
        // imagem nossa e nunca pode disparar exclusão.
        if (urlOrKey == null || !StringUtils.hasText(cloudName)) {
            return false;
        }
        try {
            URI uri = URI.create(urlOrKey.trim());
            return "res.cloudinary.com".equalsIgnoreCase(uri.getHost())
                    && uri.getPath() != null
                    && uri.getPath().startsWith("/" + cloudName + "/image/upload/");
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /**
     * Destroy assinado extraindo o public_id da URL salva. Tolerante a
     * falha por contrato: só loga, nunca lança.
     */
    @Override
    public void deletePicture(String urlOrKey) {
        try {
            if (!isConfigured()) {
                log.warn("Cloudinary não configurado; imagem não removida: {}", urlOrKey);
                return;
            }
            String publicId = CloudinaryUrls.extractPublicId(urlOrKey);
            // Só apaga asset da pasta do app: public_id fora dela
            // (outro produto/pasta da mesma conta) nunca é nosso.
            if (!StringUtils.hasText(publicId) || !publicId.startsWith(FOLDER + "/")) {
                log.warn("Não foi possível extrair public_id de: {}", urlOrKey);
                return;
            }
            String timestamp = String.valueOf(Instant.now().getEpochSecond());
            Map<String, String> signedParams = Map.of(
                    "public_id", publicId,
                    "timestamp", timestamp);
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("public_id", publicId);
            form.add("timestamp", timestamp);
            form.add("api_key", apiKey);
            form.add("signature", CloudinaryUrls.signature(signedParams, apiSecret));

            restClient
                    .post()
                    .uri("/{cloud}/image/destroy", cloudName)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Image deleted from Cloudinary: {}", publicId);
        } catch (Exception e) {
            log.warn("Falha ao remover imagem do Cloudinary ({}): {}", urlOrKey, e.getMessage());
        }
    }

    /** SHA-1 hex de {@code k1=v1&k2=v2...} (chaves ordenadas) + api_secret. */
    public static String signature(Map<String, String> params, String apiSecret) {
        return CloudinaryUrls.signature(params, apiSecret);
    }

    public static String withDeliveryTransformation(String secureUrl) {
        return CloudinaryUrls.withDeliveryTransformation(secureUrl);
    }

    public static String extractPublicId(String urlOrKey) {
        return CloudinaryUrls.extractPublicId(urlOrKey);
    }

    private record UploadResponse(@com.fasterxml.jackson.annotation.JsonProperty("secure_url") String secureUrl) {}
}
