package com.myportfy.media.infrastructure.storage;

import java.io.InputStream;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Stub de armazenamento de imagem da suíte E2E (perfil {@code e2e},
 * só na stack descartável do docker-compose.e2e.yml): guarda os
 * bytes no diretório compartilhado com o front (volume
 * {@code e2e-images} do compose, propriedade {@code e2e.image.dir}
 * ou variável {@code E2E_IMAGE_DIR}) e devolve uma URL local
 * determinística, sem chamar Cloudinary/S3 nem gastar cota real.
 * Guardar os bytes de verdade importa: sem eles o navegador nunca
 * carrega a foto (a URL respondia o fallback HTML do preview) e
 * os testes que medem a imagem carregada (proporção, naturalWidth)
 * ficavam inalcançáveis (#1156). Fora do perfil {@code e2e} o bean
 * nem existe, então produção nunca o seleciona.
 */
@Component
@Profile("e2e")
public class E2eImageStorageProvider implements ImageStorageProvider {

    static final String BASE_URL = "http://localhost:3000/e2e-images/";

    @Override
    public String name() {
        return "e2e-stub";
    }

    /** Antes de Cloudinary (10) e S3 (20): no E2E ele sempre vence. */
    @Override
    public int priority() {
        return 5;
    }

    @Override
    public boolean isConfigured() {
        return true;
    }

    @Override
    public boolean owns(String urlOrKey) {
        return urlOrKey != null && urlOrKey.startsWith(BASE_URL);
    }

    @Override
    public URI uploadFile(InputStream is, String fileName, String contentType) {
        String safeName = fileName == null ? "image" : fileName.replaceAll("[^A-Za-z0-9._-]", "-");
        try {
            byte[] bytes = is.readAllBytes();
            Path dir = imageDir();
            Files.createDirectories(dir);
            Files.write(dir.resolve(safeName + ".jpg"), bytes);
        } catch (Exception ignored) {
            // Stub: falhar ao persistir não derruba a jornada E2E;
            // sem o arquivo, o preview responde a imagem padrão.
        }
        return URI.create(BASE_URL + safeName + ".jpg");
    }

    private static Path imageDir() {
        String configured = System.getProperty("e2e.image.dir");
        if (configured == null || configured.isBlank()) {
            configured = System.getenv("E2E_IMAGE_DIR");
        }
        return Path.of(configured == null || configured.isBlank() ? "/e2e-images" : configured);
    }

    @Override
    public void deletePicture(String urlOrKey) {
        // Nada foi persistido; apagar é no-op.
    }
}
