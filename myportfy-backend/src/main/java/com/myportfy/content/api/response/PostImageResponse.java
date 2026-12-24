package com.myportfy.content.api.response;

import com.myportfy.content.domain.PostImage;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Imagem da galeria da publicação (#559): só o identificador público
 * sai da API — o id sequencial interno nunca é exposto.
 */
public record PostImageResponse(
        UUID publicId,
        String url,
        int position,
        BigDecimal imageFocusX,
        BigDecimal imageFocusY,
        BigDecimal imageScale) {

    public static PostImageResponse from(PostImage image) {
        return new PostImageResponse(
                image.getPublicId(),
                image.getImageUrl(),
                image.getPosition(),
                image.getImageFocusX(),
                image.getImageFocusY(),
                image.getImageScale());
    }
}
