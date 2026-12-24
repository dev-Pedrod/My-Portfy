package com.myportfy.content.domain;

import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Uma imagem da galeria da publicação (#559): posição ordenada
 * (0 = capa) e ajuste de recorte próprio (foco/escala dos gestos).
 * A capa se reflete em {@code _post.imageurl} (denormalizada) para
 * os consumidores de imagem única.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "post_image")
public class PostImage extends DomainEntity {

    public static final BigDecimal DEFAULT_FOCUS = new BigDecimal("0.5");
    public static final BigDecimal DEFAULT_SCALE = new BigDecimal("1.00");

    // Identificador público opaco: é o identificador da imagem nas
    // respostas e nas rotas; o id numérico interno não sai da API.
    @Column(name = "public_id", nullable = false, unique = true)
    private UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = UUID.randomUUID();
        }
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @Column(name = "image_url", nullable = false, length = 1024)
    private String imageUrl;

    @Column(nullable = false)
    private int position;

    @Column(name = "image_focus_x", nullable = false, precision = 5, scale = 4)
    private BigDecimal imageFocusX = DEFAULT_FOCUS;

    @Column(name = "image_focus_y", nullable = false, precision = 5, scale = 4)
    private BigDecimal imageFocusY = DEFAULT_FOCUS;

    @Column(name = "image_scale", nullable = false, precision = 4, scale = 2)
    private BigDecimal imageScale = DEFAULT_SCALE;

    public PostImage(Post post, String imageUrl, int position) {
        this.post = post;
        this.imageUrl = imageUrl;
        this.position = position;
    }
}
