package com.myportfy.media.application;

/**
 * Derivadas de imagem por superfície de exibição (#1093): generaliza
 * o mecanismo da imagem de comentário (#640) — a API reescreve a URL
 * de entrega do Cloudinary com a transformação da superfície que vai
 * exibir a imagem, e o arquivo original fica preservado no provedor
 * para as exibições grandes. A derivação nasce na leitura, então
 * conteúdo antigo é coberto sem migração nem re-upload.
 *
 * <p>GIF fica fora de qualquer derivada (animação): a URL volta
 * intacta. URL que não é entrega do Cloudinary (outro provedor, stub)
 * também volta intacta — sem transformação aplicável; com o S3 ativo
 * as superfícies entregam o original (degradação aceita, registrada
 * na #1093).
 */
public final class ImageDelivery {

    /** Superfície de exibição e a transformação que ela pede. */
    public enum Surface {
        /** Feed e listas de posts (salvos, perfil, meus posts): moldura de ~600px × 2 (retina). */
        FEED("c_limit,w_1200,f_auto,q_auto"),
        /** Post aberto: foto em largura cheia, teto de 85vh. */
        DETAIL("c_limit,w_2048,f_auto,q_auto"),
        /** Portfólio, bloco de imagem principal. */
        PORTFOLIO_MAIN("c_limit,w_1600,f_auto,q_auto"),
        /** Portfólio, miniatura de grade (card e post destacado). */
        PORTFOLIO_THUMBNAIL("c_limit,w_800,f_auto,q_auto");

        private final String transformation;

        Surface(String transformation) {
            this.transformation = transformation;
        }
    }

    private static final String UPLOAD_SEGMENT = "/image/upload/";

    private ImageDelivery() {}

    /** URL derivada para a superfície; GIF e URL fora do Cloudinary voltam intactos. */
    public static String derive(String imageUrl, Surface surface) {
        if (imageUrl == null || isGif(imageUrl)) {
            return imageUrl;
        }
        return rewrite(imageUrl, surface.transformation);
    }

    /**
     * Núcleo da reescrita, compartilhado com a derivada do comentário
     * (#640): troca a transformação salva no upload pela pedida, ou
     * insere a transformação logo após o {@code /upload/} quando a URL
     * salva não tem nenhuma.
     */
    static String rewrite(String imageUrl, String transformation) {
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
            // trocada pela derivada da superfície; versão e caminho
            // ficam como estão.
            return imageUrl.substring(0, start) + transformation + imageUrl.substring(slash);
        }
        // Sem transformação (versão ou publicId primeiro): a derivada
        // entra logo após o /upload/, antes da versão.
        return imageUrl.substring(0, start) + transformation + "/" + imageUrl.substring(start);
    }

    /** GIF é animação: nenhuma derivada se aplica, em nenhuma superfície. */
    private static boolean isGif(String imageUrl) {
        String path = imageUrl;
        int query = path.indexOf('?');
        if (query >= 0) path = path.substring(0, query);
        int fragment = path.indexOf('#');
        if (fragment >= 0) path = path.substring(0, fragment);
        return path.toLowerCase(java.util.Locale.ROOT).endsWith(".gif");
    }

    /** Segmento de transformação: pares chave_valor separados por vírgula. */
    private static boolean isTransformation(String segment) {
        return segment.matches("[a-z]+_[^/,]+(,[a-z]+_[^/,]+)*");
    }
}
