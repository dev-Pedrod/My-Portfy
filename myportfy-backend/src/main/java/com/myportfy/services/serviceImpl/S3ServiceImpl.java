package com.myportfy.services.serviceImpl;

import com.myportfy.services.IS3Service;
import com.myportfy.services.exceptions.FileException;
import com.myportfy.utils.image.ImageUtils;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.awscore.exception.AwsServiceException;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetUrlRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;

@Service
@Slf4j
public class S3ServiceImpl implements IS3Service {

    private final S3Client s3Client;
    private final String bucketName;

    public S3ServiceImpl(S3Client s3Client, @Value("${s3.bucket}") String bucketName) {
        this.s3Client = s3Client;
        this.bucketName = bucketName;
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
            byte[] bytes = is.readAllBytes();
            if (bytes.length == 0) {
                throw new FileException("Nenhum arquivo de imagem foi enviado.");
            }
            if (bytes.length > ImageUtils.MAX_IMAGE_SIZE_BYTES) {
                throw new FileException("A imagem deve ter no máximo 5MB.");
            }
            log.info("Upload started for file: {}", fileName);
            s3Client.putObject(PutObjectRequest.builder()
                            .bucket(bucketName)
                            .key(fileName)
                            .contentType(contentType)
                            .build(),
                    RequestBody.fromBytes(bytes));
            log.info("Upload completed for object: {}", fileName);
            return s3Client.utilities().getUrl(GetUrlRequest.builder()
                    .bucket(bucketName)
                    .key(fileName)
                    .build()).toURI();
        } catch (FileException e) {
            throw e;
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo para upload.");
        } catch (AwsServiceException | SdkClientException e) {
            log.error("Erro no upload para o S3: {}", fileName, e);
            String detail = e.getMessage() == null ? "" : e.getMessage().toLowerCase();
            if (detail.contains("credential") || detail.contains("access key")
                    || detail.contains("no such bucket") || detail.contains("nosuchbucket")) {
                throw new FileException(
                        "Upload de imagens não está configurado no servidor (credenciais ou bucket do S3).",
                        FileException.IMAGE_STORAGE_NOT_CONFIGURED);
            }
            throw new FileException("Erro ao enviar arquivo para o S3.");
        } catch (Exception e) {
            throw new FileException("Erro ao converter URL para URI");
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
            s3Client.deleteObject(DeleteObjectRequest.builder()
                    .bucket(bucketName)
                    .key(key)
                    .build());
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
