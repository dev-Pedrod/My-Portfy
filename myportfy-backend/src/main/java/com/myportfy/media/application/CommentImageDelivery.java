package com.myportfy.media.application;

/**
 * Entrega da imagem de comentário na medida da exibição (#640): o
 * comentário exibe no máximo 36rem × 32rem, então a API entrega a
 * derivada do Cloudinary com teto de 720×640 ({@code c_limit} — nunca
 * amplia imagem menor), formato e qualidade automáticos. O arquivo
 * original fica preservado no provedor; a derivação nasce na leitura,
 * então comentários antigos são cobertos sem migração nem re-upload.
 * URL que não é entrega do Cloudinary (outro provedor, stub) volta
 * intacta — sem transformação aplicável. A reescrita da URL é a
 * mesma das demais superfícies (#1093, {@link ImageDelivery}); o
 * comentário mantém a transformação própria dele.
 */
public final class CommentImageDelivery {

    private static final String TRANSFORMATION = "c_limit,w_720,h_640,f_auto,q_auto";

    private CommentImageDelivery() {}

    public static String derive(String imageUrl) {
        return ImageDelivery.rewrite(imageUrl, TRANSFORMATION);
    }
}
