package com.myportfy.services.serviceImpl;

import com.myportfy.services.IImageStorageService;
import com.myportfy.services.exceptions.FileException;
import com.myportfy.services.storage.ImageStorageProvider;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Seletor de provedor de imagens (@Primary): recebe todos os
 * {@link ImageStorageProvider} registrados como beans, ordena por
 * {@link ImageStorageProvider#priority()} e usa o primeiro configurado
 * (hoje Cloudinary, depois S3). Sem nenhum configurado, o upload falha
 * com {@code IMAGE_STORAGE_NOT_CONFIGURED} — o post/perfil continua
 * existindo sem imagem, só o upload falha.
 *
 * <p>Adicionar um provedor novo não toca nesta classe: basta o novo
 * {@code @Component} implementar a interface. Ver
 * {@code docs/architecture.md}.
 */
@Service
@Primary
@Slf4j
public class ImageStorageServiceImpl implements IImageStorageService {

    private final List<ImageStorageProvider> providers;

    public ImageStorageServiceImpl(List<ImageStorageProvider> providers) {
        this.providers = providers.stream()
                .sorted(Comparator.comparingInt(ImageStorageProvider::priority))
                .toList();
    }

    @Override
    public boolean isConfigured() {
        return activeProvider().isPresent();
    }

    @Override
    public URI uploadFile(InputStream is, String fileName, String contentType) {
        return activeProvider()
                .orElseThrow(() -> new FileException(
                        "Upload de imagens não está configurado no servidor "
                                + "(defina as variáveis de um provedor de imagens, "
                                + "ex.: CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET "
                                + "ou as variáveis do S3).",
                        FileException.IMAGE_STORAGE_NOT_CONFIGURED))
                .uploadFile(is, fileName, contentType);
    }

    /**
     * Roteia pela URL salva: quem reconhece a URL como sua
     * ({@link ImageStorageProvider#owns}) apaga, mesmo que não seja o
     * provedor de upload atual. Sem dono reconhecido, tenta o provedor
     * ativo. Nunca lança: remover imagem antiga é best-effort.
     */
    @Override
    public void deletePicture(String urlOrKey) {
        if (urlOrKey == null || urlOrKey.isBlank()) {
            return;
        }
        try {
            Optional<ImageStorageProvider> owner = providers.stream()
                    .filter(provider -> provider.owns(urlOrKey))
                    .findFirst();
            Optional<ImageStorageProvider> target = owner.isPresent()
                    ? owner : activeProvider();
            if (target.isEmpty()) {
                log.warn("Nenhum provedor de imagens configurado; "
                        + "imagem não removida: {}", urlOrKey);
                return;
            }
            target.get().deletePicture(urlOrKey);
        } catch (Exception e) {
            log.warn("Falha ao remover imagem {}: {}", urlOrKey, e.getMessage());
        }
    }

    private Optional<ImageStorageProvider> activeProvider() {
        return providers.stream()
                .filter(ImageStorageProvider::isConfigured)
                .findFirst();
    }
}
