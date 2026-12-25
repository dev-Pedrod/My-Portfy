package com.myportfy.media.application;

/**
 * Entrega da imagem de comentário na medida da exibição (#640): o
 * comentário exibe no máximo 36rem × 32rem, então a API entrega a
 * derivada do Cloudinary com teto de 720×640 ({@code c_limit} — nunca
 * amplia imagem menor), formato e qualidade automáticos. O arquivo
 * original fica preservado no provedor; a derivação nasce na leitura,
 * então comentários antigos são cobertos sem migração nem re-upload.
 * URL que não é entrega do Cloudinary (outro provedor, stub) volta
 * intacta — sem transformação aplicável.
 */
public final class CommentImageDelivery {

    private static final String TRANSFORMATION = "c_limit,w_720,h_640,f_auto,q_auto";
    private static final String UPLOAD_SEGMENT = "/image/upload/";

    private CommentImageDelivery() {}

    public static String derive(String imageUrl) {
        if (imageUrl == null || imageUrl.isBlank() || !imageUrl.contains("res.cloudinary.com")) {
            return imageUrl;
        }
        int marker = imageUrl.indexOf(UPLOAD_SEGMENT);
        if (marker < 0) return imageUrl;
        int start = marker + UPLOAD_SEGMENT.length();
        int slash = imageUrl.indexOf('/', start);
        if (slash < 0) return imageUrl;
        String firstSegment = imageUrl.substring(start, slash);
        if (isTransformation(firstSegment)) {
            // A transformação salva no upload (f_auto,q_auto:best) é
            // trocada pela derivada do comentário; versão e caminho
            // ficam como estão.
            return imageUrl.substring(0, start) + TRANSFORMATION + imageUrl.substring(slash);
        }
        // Sem transformação (versão ou publicId primeiro): a derivada
        // entra logo após o /upload/, antes da versão.
        return imageUrl.substring(0, start) + TRANSFORMATION + "/" + imageUrl.substring(start);
    }

    /** Segmento de transformação: pares chave_valor separados por vírgula. */
    private static boolean isTransformation(String segment) {
        return segment.matches("[a-z]+_[^/,]+(,[a-z]+_[^/,]+)*");
    }
}
