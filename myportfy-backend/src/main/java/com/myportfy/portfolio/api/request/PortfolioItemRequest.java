package com.myportfy.portfolio.api.request;

import com.myportfy.platform.api.validation.HttpUrl;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioItemRequest {
    @Size(max = 120, message = "O título do item deve ter no máximo 120 caracteres.")
    private String title;

    @Size(max = 120, message = "O subtítulo do item deve ter no máximo 120 caracteres.")
    private String subtitle;

    @Size(max = 6000, message = "A descrição do item deve ter no máximo 1000 caracteres.")
    private String description;

    @HttpUrl(message = "A URL da imagem deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL da imagem deve ter no máximo 500 caracteres.")
    private String imageUrl;

    @Pattern(
            regexp = "(|https?://\\S+|mailto:[^\\s@]+@[^\\s@]+\\.[^\\s@]+|tel:\\+?[0-9()\\-\\s]+)",
            message = "O link deve ser uma URL http/https, e-mail ou telefone válido.")
    @Size(max = 500, message = "A URL do link deve ter no máximo 500 caracteres.")
    private String linkUrl;

    private Integer sortOrder;
    /** Post destacado (seção POSTS); null nos demais itens. */
    private Long postId;

    /** Identificador público do post destacado (#569): a escrita usa ele; o postId é resolvido no servidor. */
    private java.util.UUID postPublicId;
    /** Contadores atuais do post destacado (somente leitura). */
    private Integer reactionCount;

    private Integer commentCount;

    @Pattern(
            regexp =
                    "github|gitlab|bitbucket|linkedin|instagram|facebook|x|twitter|youtube|tiktok|whatsapp|telegram|discord|slack|twitch|spotify|soundcloud|medium|devto|hashnode|stackoverflow|codepen|codesandbox|kaggle|behance|dribbble|figma|pinterest|reddit|snapchat|threads|mastodon|bluesky|rss|email|phone|website|link",
            message = "Ícone de rede social inválido.")
    private String icon;

    @Pattern(regexp = "TEXT|IMAGE|CTA|DIVIDER|LIST|CARD", message = "Tipo de bloco inválido.")
    private String kind;

    @DecimalMin(value = "0.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco horizontal da imagem deve ficar entre 0 e 1.")
    private BigDecimal imageFocusX;

    @DecimalMin(value = "0.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    @DecimalMax(value = "1.0", message = "O foco vertical da imagem deve ficar entre 0 e 1.")
    private BigDecimal imageFocusY;

    @DecimalMin(value = "1.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    @DecimalMax(value = "4.0", message = "A escala da imagem deve ficar entre 1 e 4.")
    private BigDecimal imageScale;

    public PortfolioItemRequest(
            String title, String subtitle, String description, String imageUrl, String linkUrl, Integer sortOrder) {
        this(
                title,
                subtitle,
                description,
                imageUrl,
                linkUrl,
                sortOrder,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null);
    }
}
