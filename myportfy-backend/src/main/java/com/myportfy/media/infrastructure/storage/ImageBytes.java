package com.myportfy.media.infrastructure.storage;

import com.myportfy.media.application.ImageUploadValidation;
import com.myportfy.shared.domain.FileException;
import java.io.IOException;
import java.io.InputStream;

/**
 * Leitura/validação compartilhada pelos provedores de imagem: todos
 * recebem os bytes já processados em memória e aplicam os mesmos
 * limites, então a regra fica num lugar só.
 */
final class ImageBytes {

    private ImageBytes() {}

    static byte[] readValidated(InputStream is) {
        final byte[] bytes;
        try {
            bytes = is.readAllBytes();
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo para upload.");
        }
        if (bytes.length == 0) {
            throw new FileException("Nenhum arquivo de imagem foi enviado.");
        }
        if (bytes.length > ImageUploadValidation.MAX_IMAGE_SIZE_BYTES) {
            throw new FileException("A imagem deve ter no máximo 15MB.");
        }
        return bytes;
    }
}
