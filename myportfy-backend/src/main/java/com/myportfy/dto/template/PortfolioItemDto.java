package com.myportfy.dto.template;

import com.myportfy.utils.validators.HttpUrl;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioItemDto {
    @Size(max = 120, message = "O título do item deve ter no máximo 120 caracteres.")
    private String title;
    @Size(max = 120, message = "O subtítulo do item deve ter no máximo 120 caracteres.")
    private String subtitle;
    @Size(max = 1000, message = "A descrição do item deve ter no máximo 1000 caracteres.")
    private String description;
    @HttpUrl(message = "A URL da imagem deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL da imagem deve ter no máximo 500 caracteres.")
    private String imageUrl;
    @HttpUrl(message = "A URL do link deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL do link deve ter no máximo 500 caracteres.")
    private String linkUrl;
    private Integer sortOrder;
}
