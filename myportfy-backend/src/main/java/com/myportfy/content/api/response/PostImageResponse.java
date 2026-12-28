package com.myportfy.content.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.content.domain.PostImage;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Imagem da galeria da publicação (#559): só o identificador público
 * sai da API — o id sequencial interno nunca é exposto. Desde a
 * #1014 a resposta carrega também os ajustes de exibição da foto:
 * o enquadramento do feed ({@code focusX}/{@code focusY}/{@code
 * scale}, sempre presentes, com o padrão 0.5/0.5/1 = sem ajuste) e o
 * corte do post aberto ({@code detailCrop*}), que só sai quando há
 * corte gravado — os consumidores são a renderização do feed e a do
 * post aberto no front.
 */
@JsonInclude(NON_NULL)
public record PostImageResponse(
        UUID publicId,
        String url,
        int position,
        BigDecimal focusX,
        BigDecimal focusY,
        BigDecimal scale,
        BigDecimal detailCropX,
        BigDecimal detailCropY,
        BigDecimal detailCropWidth,
        BigDecimal detailCropHeight) {

    public static PostImageResponse from(PostImage image) {
        return new PostImageResponse(
                image.getPublicId(),
                image.getImageUrl(),
                image.getPosition(),
                image.getImageFocusX(),
                image.getImageFocusY(),
                image.getImageScale(),
                image.getDetailCropX(),
                image.getDetailCropY(),
                image.getDetailCropWidth(),
                image.getDetailCropHeight());
    }
}
