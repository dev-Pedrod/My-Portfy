package com.myportfy.media.infrastructure.storage;

import java.io.InputStream;
import java.net.URI;

/**
 * Um provedor de armazenamento de imagens (Cloudinary, S3, ...).
 *
 * <p>Contrato plug-and-play: para adicionar um provedor novo basta criar
 * uma classe {@code @Component} implementando esta interface — o Spring
 * a injeta na lista do seletor ({@code ImageStorageService}), que
 * ordena por {@link #priority()} e escolhe o primeiro
 * {@link #isConfigured() configurado}. Nenhum outro arquivo muda
 * (Open/Closed). Ver {@code docs/architecture.md}.
 */
public interface ImageStorageProvider {

    /** Nome curto para logs/diagnóstico (ex.: {@code "cloudinary"}). */
    String name();

    /**
     * Prioridade de seleção: menor = preferido. Use faixas espaçadas
     * (10, 20, 30...) para caber um provedor novo entre os existentes
     * sem renumerar.
     */
    int priority();

    /** True quando as credenciais/config deste provedor estão presentes. */
    boolean isConfigured();

    /**
     * True quando a URL salva (ou chave legada) pertence a este provedor.
     * É o que permite apagar uma imagem antiga no provedor certo mesmo
     * depois de trocar o provedor de upload. Cada provedor reconhece as
     * próprias URLs; chave legada sem URL é ambígua e só deve ser
     * reivindicada por quem historicamente a gerou.
     */
    boolean owns(String urlOrKey);

    /**
     * True quando a URL é uma URL de upload deste provedor — a que o
     * {@link #uploadFile} devolveu. É a régua de VALIDAÇÃO de entrada
     * (ex.: {@code imageUrl} de comentário): mais estrita que
     * {@link #owns}, que serve ao roteamento de deleção e aceita
     * formatos legados de qualquer época. Quem reconhece as próprias
     * URLs com host e caminho exatos pode usar o padrão ({@code owns});
     * quem reconhece por família de host sobrescreve com a forma exata
     * das URLs que gera.
     */
    default boolean ownsUploadedUrl(String url) {
        return owns(url);
    }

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
     * derrubar o fluxo que chamou — logue e retorne.
     */
    void deletePicture(String urlOrKey);
}
