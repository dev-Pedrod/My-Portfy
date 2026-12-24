package com.myportfy.content.api.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Ajuste de recorte de uma imagem da galeria (#559): foco (0..1) e
 * escala (1..4), nas mesmas faixas do recorte do portfólio. Campo
 * ausente mantém o valor atual (PATCH parcial).
 */
@NoArgsConstructor
@Getter
@Setter
public class PostImageCropRequest {

    @DecimalMin(value = "0.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    private BigDecimal imageFocusX;

    @DecimalMin(value = "0.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    private BigDecimal imageFocusY;

    @DecimalMin(value = "1.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    @DecimalMax(value = "4.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    private BigDecimal imageScale;
}
