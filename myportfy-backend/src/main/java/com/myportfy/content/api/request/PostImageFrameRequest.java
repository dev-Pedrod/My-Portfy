package com.myportfy.content.api.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Ajuste de exibição de uma foto da galeria (#1014): o
 * enquadramento do feed (foco 0–1 e escala 1–4, os mesmos campos da
 * V45) e o corte livre do post aberto. {@code detailCrop} nulo
 * limpa o corte; presente, o retângulo inteiro é exigido e precisa
 * caber na foto (a soma posição + tamanho é conferida no caso de
 * uso, e o CHECK da V63 garante no banco).
 */
@NoArgsConstructor
@Getter
@Setter
public class PostImageFrameRequest {

    @NotNull(message = "O foco horizontal da imagem é obrigatório.")
    @DecimalMin(value = "0.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    private BigDecimal focusX;

    @NotNull(message = "O foco vertical da imagem é obrigatório.")
    @DecimalMin(value = "0.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    private BigDecimal focusY;

    @NotNull(message = "A escala da imagem é obrigatória.")
    @DecimalMin(value = "1.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    @DecimalMax(value = "4.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    private BigDecimal scale;

    @Valid
    private DetailCrop detailCrop;

    /** Retângulo do corte do post aberto, em frações da foto (0–1). */
    @NoArgsConstructor
    @Getter
    @Setter
    public static class DetailCrop {

        @NotNull(message = "A posição horizontal do corte é obrigatória.")
        @DecimalMin(value = "0.0", message = "A posição horizontal do corte deve ficar entre 0 e 1.")
        @DecimalMax(value = "1.0", message = "A posição horizontal do corte deve ficar entre 0 e 1.")
        private BigDecimal x;

        @NotNull(message = "A posição vertical do corte é obrigatória.")
        @DecimalMin(value = "0.0", message = "A posição vertical do corte deve ficar entre 0 e 1.")
        @DecimalMax(value = "1.0", message = "A posição vertical do corte deve ficar entre 0 e 1.")
        private BigDecimal y;

        @NotNull(message = "A largura do corte é obrigatória.")
        @DecimalMin(value = "0.1", message = "A largura do corte deve ficar entre 0.1 e 1.")
        @DecimalMax(value = "1.0", message = "A largura do corte deve ficar entre 0.1 e 1.")
        private BigDecimal width;

        @NotNull(message = "A altura do corte é obrigatória.")
        @DecimalMin(value = "0.1", message = "A altura do corte deve ficar entre 0.1 e 1.")
        @DecimalMax(value = "1.0", message = "A altura do corte deve ficar entre 0.1 e 1.")
        private BigDecimal height;
    }
}
