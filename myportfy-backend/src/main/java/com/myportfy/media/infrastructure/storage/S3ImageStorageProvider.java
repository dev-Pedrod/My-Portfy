package com.myportfy.media.infrastructure.storage;

import com.myportfy.media.infrastructure.S3Properties;
import com.myportfy.shared.domain.FileException;
import java.io.InputStream;
import java.net.URI;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.awscore.exception.AwsServiceException;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetUrlRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

/**
 * Provedor S3 de imagens (fallback do Cloudinary). URLs públicas vêm do
 * AWS SDK; chaves legadas sem URL também são dele, pois era o provedor
 * original do projeto.
 */
@Component
@Slf4j
public class S3ImageStorageProvider implements ImageStorageProvider {

    private final S3Client s3Client;
    private final String bucketName;
    private final String region;

    public S3ImageStorageProvider(S3Client s3Client, S3Properties s3) {
        this.s3Client = s3Client;
        this.bucketName = s3.bucket();
        this.region = s3.region();
    }

    @Override
    public String name() {
        return "s3";
    }

    @Override
    public int priority() {
        return 20;
    }

    @Override
    public boolean isConfigured() {
        return bucketName != null && !bucketName.isBlank();
    }

    @Override
    public URI uploadFile(InputStream is, String fileName, String contentType) {
        if (!isConfigured()) {
            throw new FileException(
                    "Upload de imagens não está configurado no servidor (S3_BUCKET ausente).",
                    FileException.IMAGE_STORAGE_NOT_CONFIGURED);
        }
        try {
            // RequestBody.fromInputStream exige o tamanho; as imagens já vêm
            // processadas em memória, então ler os bytes é o caminho simples.
            byte[] bytes = ImageBytes.readValidated(is);
            log.info("Upload started for file: {}", fileName);
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucketName)
                            .key(fileName)
                            .contentType(contentType)
                            .build(),
                    RequestBody.fromBytes(bytes));
            log.info("Upload completed for object: {}", fileName);
            return s3Client.utilities()
                    .getUrl(GetUrlRequest.builder()
                            .bucket(bucketName)
                            .key(fileName)
                            .build())
                    .toURI();
        } catch (FileException e) {
            throw e;
        } catch (AwsServiceException | SdkClientException e) {
            log.error("Erro no upload para o S3: {}", fileName, e);
            String detail = e.getMessage() == null ? "" : e.getMessage().toLowerCase();
            if (detail.contains("credential")
                    || detail.contains("access key")
                    || detail.contains("no such bucket")
                    || detail.contains("nosuchbucket")) {
                throw new FileException(
                        "Upload de imagens não está configurado no servidor (credenciais ou bucket do S3).",
                        FileException.IMAGE_STORAGE_NOT_CONFIGURED);
            }
            throw new FileException("Erro ao enviar arquivo para o S3.");
        } catch (Exception e) {
            throw new FileException("Erro ao converter URL para URI");
        }
    }

    @Override
    public boolean owns(String urlOrKey) {
        if (urlOrKey == null || urlOrKey.isBlank()) {
            return false;
        }
        String value = urlOrKey.trim();
        if (value.startsWith("http://") || value.startsWith("https://")) {
            return value.contains("amazonaws.com");
        }
        // Chave legada sem URL: gerada pelo S3, provedor original.
        // Só reivindica quando configurado, para o delete cair no
        // provedor ativo quando o S3 não está mais em uso.
        return isConfigured();
    }

    /**
     * Validação de entrada (#748): só a URL que o nosso upload gera —
     * https no host virtual do NOSSO bucket ({@code <bucket>.s3.<região>.
     * amazonaws.com}, a forma do {@code getUrl} do SDK). O {@code owns}
     * aceita qualquer {@code amazonaws.com} porque serve à deleção de
     * legados; aceitar isso na entrada deixaria um bucket S3 de
     * terceiros passar como "imagem nossa".
     */
    @Override
    public boolean ownsUploadedUrl(String url) {
        if (!isConfigured() || url == null) {
            return false;
        }
        try {
            java.net.URI uri = java.net.URI.create(url.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
                return false;
            }
            String host = uri.getHost().toLowerCase(java.util.Locale.ROOT);
            return host.equals(bucketName + ".s3." + region + ".amazonaws.com")
                    || host.equals(bucketName + ".s3.amazonaws.com");
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /**
     * Aceita a URL pública salva ou a chave legada; extrai a chave do
     * último segmento do caminho. Tolerante a falha (só loga).
     */
    @Override
    public void deletePicture(String urlOrKey) {
        try {
            if (!isConfigured()) {
                log.warn("S3 não configurado; imagem não removida: {}", urlOrKey);
                return;
            }
            String key = extractKey(urlOrKey);
            log.info("Deleting image: {}", key);
            s3Client.deleteObject(
                    DeleteObjectRequest.builder().bucket(bucketName).key(key).build());
        } catch (Exception e) {
            log.warn("Falha ao remover imagem do S3 ({}): {}", urlOrKey, e.getMessage());
        }
    }

    static String extractKey(String urlOrKey) {
        if (urlOrKey == null) {
            return null;
        }
        String value = urlOrKey.trim();
        if (value.startsWith("http://") || value.startsWith("https://")) {
            String path = URI.create(value).getPath();
            int slash = path.lastIndexOf('/');
            return slash >= 0 ? path.substring(slash + 1) : path;
        }
        return value;
    }
}
