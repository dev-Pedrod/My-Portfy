package com.myportfy.portfolio.api.response;

import com.myportfy.platform.api.validation.HttpUrl;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioItemResponse {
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

    /**
     * Interno (pipeline de salvamento: ordem recalculada no
     * servidor); nunca serializado (#926) — como o {@code postId}
     * abaixo, a ordem não sai da API.
     */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Integer sortOrder;
    /** Post destacado (seção POSTS); null nos demais itens. */
    /** Interno (documento salvo e validação); nunca serializado (#569). */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Long postId;
    /** Identificador público do post destacado; links usam ele (#536). */
    private UUID postPublicId;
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

    /** Ponto focal horizontal do recorte da imagem do card (0..1). */
    private BigDecimal imageFocusX;

    /** Ponto focal vertical do recorte da imagem do card (0..1). */
    private BigDecimal imageFocusY;

    /** Zoom do recorte da imagem do card (1..4). */
    private BigDecimal imageScale;

    public PortfolioItemResponse(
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
