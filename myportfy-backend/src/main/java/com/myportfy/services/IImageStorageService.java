package com.myportfy.services;

import java.io.InputStream;
import java.net.URI;

/**
 * Armazenamento de imagens (foto de perfil e imagem de post).
 *
 * Implementações: Cloudinary (preferencial, plano free) e S3 (fallback).
 * Quem injeta esta interface recebe o seletor
 * {@code ImageStorageServiceImpl} (@Primary), que escolhe o provedor
 * configurado; sem nenhum configurado, o upload falha com
 * {@code FileException} de código {@code IMAGE_STORAGE_NOT_CONFIGURED}.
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

    /** True quando as credenciais deste provedor estão presentes. */
    boolean isConfigured();
}
