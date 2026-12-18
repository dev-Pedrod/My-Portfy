package com.myportfy.services.serviceImpl;

import com.myportfy.services.IImageStorageService;
import com.myportfy.services.exceptions.FileException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;

/**
 * Seletor de provedor de imagens (@Primary): Cloudinary quando
 * configurado (preferencial, plano free), senão S3 quando configurado,
 * senão erro claro {@code IMAGE_STORAGE_NOT_CONFIGURED} — o post/perfil
 * continua existindo sem imagem, só o upload falha.
 */
@Service
@Primary
@Slf4j
public class ImageStorageServiceImpl implements IImageStorageService {

    private final CloudinaryServiceImpl cloudinaryService;
    private final S3ServiceImpl s3Service;

    public ImageStorageServiceImpl(CloudinaryServiceImpl cloudinaryService,
                                   S3ServiceImpl s3Service) {
        this.cloudinaryService = cloudinaryService;
        this.s3Service = s3Service;
    }

    @Override
    public boolean isConfigured() {
        return cloudinaryService.isConfigured() || s3Service.isConfigured();
    }

    @Override
    public URI uploadFile(InputStream is, String fileName, String contentType) {
        if (cloudinaryService.isConfigured()) {
            return cloudinaryService.uploadFile(is, fileName, contentType);
        }
        if (s3Service.isConfigured()) {
            return s3Service.uploadFile(is, fileName, contentType);
        }
        throw new FileException(
                "Upload de imagens não está configurado no servidor "
                        + "(defina CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET "
                        + "ou as variáveis do S3).",
                FileException.IMAGE_STORAGE_NOT_CONFIGURED);
    }

    /**
     * Roteia pela URL salva (imagem antiga pode estar no outro provedor)
     * e nunca lança: remover imagem antiga é best-effort.
     */
    @Override
    public void deletePicture(String urlOrKey) {
        if (urlOrKey == null || urlOrKey.isBlank()) {
            return;
        }
        try {
            if (urlOrKey.contains("res.cloudinary.com")) {
                cloudinaryService.deletePicture(urlOrKey);
            } else if (s3Service.isConfigured()) {
                s3Service.deletePicture(urlOrKey);
            } else if (cloudinaryService.isConfigured()) {
                cloudinaryService.deletePicture(urlOrKey);
            } else {
                log.warn("Nenhum provedor de imagens configurado; "
                        + "imagem não removida: {}", urlOrKey);
            }
        } catch (Exception e) {
            log.warn("Falha ao remover imagem {}: {}", urlOrKey, e.getMessage());
        }
    }
}
