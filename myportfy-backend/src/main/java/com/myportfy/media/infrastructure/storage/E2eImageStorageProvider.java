package com.myportfy.media.infrastructure.storage;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.net.URI;

/**
 * Stub de armazenamento de imagem da suíte E2E (perfil {@code e2e},
 * só na stack descartável do docker-compose.e2e.yml): consome os
 * bytes e devolve uma URL local determinística, sem chamar
 * Cloudinary/S3 nem gastar cota real. Fora do perfil {@code e2e} o
 * bean nem existe, então produção nunca o seleciona.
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
        try {
            is.readAllBytes();
        } catch (Exception ignored) {
            // Stub: o conteúdo não é persistido; falha de leitura do
            // stream não deve derrubar a jornada E2E.
        }
        String safeName = fileName == null ? "image" : fileName.replaceAll("[^A-Za-z0-9._-]", "-");
        return URI.create(BASE_URL + safeName + ".jpg");
    }

    @Override
    public void deletePicture(String urlOrKey) {
        // Nada foi persistido; apagar é no-op.
    }
}
