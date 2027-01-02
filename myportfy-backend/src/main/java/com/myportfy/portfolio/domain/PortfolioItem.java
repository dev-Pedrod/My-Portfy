package com.myportfy.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Item de uma seção do portfólio: um projeto, uma habilidade (só título)
 * ou uma experiência (título + período no subtítulo + descrição).
 */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioItem {
    private String title;
    private String subtitle;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "link_url")
    private String linkUrl;

    @Column(name = "sort_order")
    private Integer sortOrder;
    /** Post destacado (seção POSTS); null nos demais itens. */
    @Column(name = "post_id")
    private Long postId;
    /** Ícone do link social (seção de contatos); null nas demais seções. */
    private String icon;
    /** Bloco interno da biblioteca (TEXT/IMAGE/CTA/DIVIDER/LIST/CARD); null = item comum legado. */
    private String kind;

    /** Ponto focal horizontal do recorte da imagem do card (fração 0..1). */
    @Column(name = "image_focus_x", precision = 5, scale = 4)
    private BigDecimal imageFocusX = DEFAULT_FOCUS;

    /** Ponto focal vertical do recorte da imagem do card (fração 0..1). */
    @Column(name = "image_focus_y", precision = 5, scale = 4)
    private BigDecimal imageFocusY = DEFAULT_FOCUS;

    /** Zoom do recorte da imagem do card sobre o enquadramento cover (1..4). */
    @Column(name = "image_scale", precision = 4, scale = 2)
    private BigDecimal imageScale = DEFAULT_SCALE;

    public static final BigDecimal DEFAULT_FOCUS = new BigDecimal("0.5");
    public static final BigDecimal DEFAULT_SCALE = BigDecimal.ONE;

    public PortfolioItem(
            String title, String subtitle, String description, String imageUrl, String linkUrl, Integer sortOrder) {
        this(title, subtitle, description, imageUrl, linkUrl, sortOrder, null, null, null);
    }

    public PortfolioItem(
            String title,
            String subtitle,
            String description,
            String imageUrl,
            String linkUrl,
            Integer sortOrder,
            Long postId,
            String icon,
            String kind) {
        this(
                title,
                subtitle,
                description,
                imageUrl,
                linkUrl,
                sortOrder,
                postId,
                icon,
                kind,
                DEFAULT_FOCUS,
                DEFAULT_FOCUS,
                DEFAULT_SCALE);
    }
}
