package com.myportfy.media.infrastructure.storage;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.myportfy.shared.domain.FileException;
import lombok.extern.slf4j.Slf4j;
import com.myportfy.media.infrastructure.CloudinaryProperties;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;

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

    public CloudinaryImageStorageProvider(@Qualifier("uploadRestClient") RestClient restClient,
                                          CloudinaryProperties cloudinary) {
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
        return StringUtils.hasText(cloudName)
                && StringUtils.hasText(apiKey)
                && StringUtils.hasText(apiSecret);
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

        String publicId = stripExtension(fileName);
        String timestamp = String.valueOf(Instant.now().getEpochSecond());
        Map<String, String> signedParams = Map.of(
                "folder", FOLDER,
                "public_id", publicId,
                "timestamp", timestamp);

        // As imagens chegam processadas em JPG; contentType pode vir
        // genérico ("image"), então só usa se for um mime de verdade.
        String mime = contentType != null && contentType.startsWith("image/")
                ? contentType : "image/jpeg";
        String dataUri = "data:" + mime + ";base64,"
                + Base64.getEncoder().encodeToString(bytes);

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("file", dataUri);
        form.add("folder", FOLDER);
        form.add("public_id", publicId);
        form.add("timestamp", timestamp);
        form.add("api_key", apiKey);
        form.add("signature", signature(signedParams, apiSecret));

        try {
            log.info("Upload started for file: {} (Cloudinary)", fileName);
            UploadResponse response = restClient.post()
                    .uri("/{cloud}/image/upload", cloudName)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(UploadResponse.class);
            if (response == null || !StringUtils.hasText(response.secureUrl())) {
                throw new FileException("Erro ao enviar arquivo para o Cloudinary.");
            }
            log.info("Upload completed for object: {} (Cloudinary)", fileName);
            return URI.create(withDeliveryTransformation(response.secureUrl()));
        } catch (FileException e) {
            throw e;
        } catch (RestClientResponseException e) {
            // Sem segredos no log: só status e corpo de erro da API.
            log.error("Cloudinary rejected upload of {}: status {} body {}",
                    fileName, e.getStatusCode(), e.getResponseBodyAsString());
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
            String publicId = extractPublicId(urlOrKey);
            // Só apaga asset da pasta do app: public_id fora dela
            // (outro produto/pasta da mesma conta) nunca é nosso.
            if (!StringUtils.hasText(publicId)
                    || !publicId.startsWith(FOLDER + "/")) {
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
            form.add("signature", signature(signedParams, apiSecret));

            restClient.post()
                    .uri("/{cloud}/image/destroy", cloudName)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Image deleted from Cloudinary: {}", publicId);
        } catch (Exception e) {
            log.warn("Falha ao remover imagem do Cloudinary ({}): {}",
                    urlOrKey, e.getMessage());
        }
    }

    /** SHA-1 hex de {@code k1=v1&k2=v2...} (chaves ordenadas) + api_secret. */
    public static String signature(Map<String, String> params, String apiSecret) {
        StringBuilder toSign = new StringBuilder();
        new TreeMap<>(params).forEach((key, value) -> {
            if (!toSign.isEmpty()) {
                toSign.append('&');
            }
            toSign.append(key).append('=').append(value);
        });
        toSign.append(apiSecret);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-1")
                    .digest(toSign.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-1 indisponível", e);
        }
    }

    /** Insere a transformação de entrega logo após {@code /upload/}. */
    public static String withDeliveryTransformation(String secureUrl) {
        String marker = "/upload/";
        int index = secureUrl.indexOf(marker);
        if (index < 0 || secureUrl.contains(marker + DELIVERY_TRANSFORMATION + "/")) {
            return secureUrl;
        }
        int insertAt = index + marker.length();
        return secureUrl.substring(0, insertAt)
                + DELIVERY_TRANSFORMATION + "/"
                + secureUrl.substring(insertAt);
    }

    /**
     * Extrai o public_id completo (com pasta) da URL de entrega, pulando
     * transformação e versão:
     * {@code .../image/upload/f_auto,.../v123/myportfy/POST-x.jpg}
     * vira {@code myportfy/POST-x}. Chave legada sem URL ganha a pasta.
     */
    public static String extractPublicId(String urlOrKey) {
        if (!StringUtils.hasText(urlOrKey)) {
            return null;
        }
        String value = urlOrKey.trim();
        int query = value.indexOf('?');
        if (query >= 0) {
            value = value.substring(0, query);
        }
        int fragment = value.indexOf('#');
        if (fragment >= 0) {
            value = value.substring(0, fragment);
        }
        value = java.net.URLDecoder.decode(value, StandardCharsets.UTF_8);
        if (!value.startsWith("http://") && !value.startsWith("https://")) {
            String key = stripExtension(value);
            return key.contains("/") ? key : FOLDER + "/" + key;
        }
        String marker = "/upload/";
        int index = value.indexOf(marker);
        if (index < 0) {
            return null;
        }
        String path = value.substring(index + marker.length());
        String[] segments = path.split("/");
        int start = 0;
        // Segmento de transformação (ex.: f_auto,q_auto,w_1600,c_limit).
        if (segments.length > 1 && segments[0].contains(",")) {
            start++;
        }
        // Segmento de versão (ex.: v1700000000).
        if (segments.length > start + 1 && segments[start].matches("v\\d+")) {
            start++;
        }
        StringBuilder publicId = new StringBuilder();
        for (int i = start; i < segments.length; i++) {
            if (!publicId.isEmpty()) {
                publicId.append('/');
            }
            publicId.append(segments[i]);
        }
        return stripExtension(publicId.toString());
    }

    private static String stripExtension(String fileName) {
        if (fileName == null) {
            return null;
        }
        int slash = fileName.lastIndexOf('/');
        int dot = fileName.lastIndexOf('.');
        return dot > slash ? fileName.substring(0, dot) : fileName;
    }

    private record UploadResponse(@JsonProperty("secure_url") String secureUrl) {
    }
}
