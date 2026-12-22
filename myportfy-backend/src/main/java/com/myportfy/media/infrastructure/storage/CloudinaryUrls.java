package com.myportfy.media.infrastructure.storage;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.util.StringUtils;

/** Assinatura e URLs públicas do Cloudinary. */
final class CloudinaryUrls {

    static final String FOLDER = "myportfy";
    static final String DELIVERY_TRANSFORMATION = "f_auto,q_auto,w_1600,c_limit";

    private CloudinaryUrls() {}

    static String signature(Map<String, String> params, String apiSecret) {
        StringBuilder toSign = new StringBuilder();
        new TreeMap<>(params).forEach((key, value) -> {
            if (!toSign.isEmpty()) {
                toSign.append('&');
            }
            toSign.append(key).append('=').append(value);
        });
        toSign.append(apiSecret);
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-1").digest(toSign.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-1 indisponível", e);
        }
    }

    /** Insere a transformação de entrega logo após {@code /upload/}. */
    static String withDeliveryTransformation(String secureUrl) {
        String marker = "/upload/";
        int index = secureUrl.indexOf(marker);
        if (index < 0 || secureUrl.contains(marker + DELIVERY_TRANSFORMATION + "/")) {
            return secureUrl;
        }
        int insertAt = index + marker.length();
        return secureUrl.substring(0, insertAt) + DELIVERY_TRANSFORMATION + "/" + secureUrl.substring(insertAt);
    }

    /**
     * Extrai o public_id completo (com pasta) da URL de entrega, pulando
     * transformação e versão:
     * {@code .../image/upload/f_auto,.../v123/myportfy/POST-x.jpg}
     * vira {@code myportfy/POST-x}. Chave legada sem URL ganha a pasta.
     */
    static String extractPublicId(String urlOrKey) {
        if (!StringUtils.hasText(urlOrKey)) {
            return null;
        }
        String value = urlOrKey.trim();
        int query = value.indexOf('?');
        if (query >= 0) {
            value = value.substring(0, query);
        }
        int fragment = value.indexOf('#');
        if (fragment >= 0) {
            value = value.substring(0, fragment);
        }
        value = java.net.URLDecoder.decode(value, StandardCharsets.UTF_8);
        if (!value.startsWith("http://") && !value.startsWith("https://")) {
            String key = stripExtension(value);
            return key.contains("/") ? key : FOLDER + "/" + key;
        }
        String marker = "/upload/";
        int index = value.indexOf(marker);
        if (index < 0) {
            return null;
        }
        String path = value.substring(index + marker.length());
        String[] segments = path.split("/");
        int start = 0;
        // Segmento de transformação (ex.: f_auto,q_auto,w_1600,c_limit).
        if (segments.length > 1 && segments[0].contains(",")) {
            start++;
        }
        // Segmento de versão (ex.: v1700000000).
        if (segments.length > start + 1 && segments[start].matches("v\\d+")) {
            start++;
        }
        StringBuilder publicId = new StringBuilder();
        for (int i = start; i < segments.length; i++) {
            if (!publicId.isEmpty()) {
                publicId.append('/');
            }
            publicId.append(segments[i]);
        }
        return stripExtension(publicId.toString());
    }

    static String stripExtension(String fileName) {
        if (fileName == null) {
            return null;
        }
        int slash = fileName.lastIndexOf('/');
        int dot = fileName.lastIndexOf('.');
        return dot > slash ? fileName.substring(0, dot) : fileName;
    }
}
