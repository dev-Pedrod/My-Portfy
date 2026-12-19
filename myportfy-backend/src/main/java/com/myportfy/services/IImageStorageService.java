package com.myportfy.services;

import java.io.InputStream;
import java.net.URI;

/**
 * Armazenamento de imagens (foto de perfil e imagem de post).
 *
 * Quem injeta esta interface recebe o seletor
 * {@code ImageStorageServiceImpl} (@Primary), que escolhe entre os
 * {@code ImageStorageProvider} registrados (hoje Cloudinary, depois
 * S3) o primeiro configurado; sem nenhum configurado, o upload falha
 * com {@code FileException} de código
 * {@code IMAGE_STORAGE_NOT_CONFIGURED}. O domínio não conhece provedor
 * nenhum — ver {@code docs/architecture.md}.
 */
public interface IImageStorageService {

    /**
     * Envia a imagem e retorna a URL pública dela.
     *
     * @param is          bytes da imagem já processada (JPG)
     * @param fileName    nome lógico do arquivo (ex.: {@code POST-<uuid>})
     * @param contentType mime type, quando conhecido
     */
    URI uploadFile(InputStream is, String fileName, String contentType);

    /**
     * Remove a imagem identificada pela URL pública salva (ou pela chave
     * legada). Tolerante a falha: apagar a imagem antiga nunca deve
     * derrubar o fluxo que chamou.
     */
    void deletePicture(String urlOrKey);

    /** True quando algum provedor de imagens está configurado. */
    boolean isConfigured();
}
