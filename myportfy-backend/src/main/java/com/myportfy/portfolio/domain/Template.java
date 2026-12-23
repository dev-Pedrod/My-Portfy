package com.myportfy.portfolio.domain;

import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

/**
 * Portfólio de um usuário: conteúdo exibido (nome, headline, bio, foto),
 * tema (cor de destaque e fontes) e as seções ordenáveis. Um por usuário.
 */
@Entity(name = "_template")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@SQLRestriction("disabled_at is null")
public class Template extends DomainEntity {
    /** Identificador público opaco (#570): o id sequencial não sai da API. */
    @Column(name = "public_id", nullable = false, unique = true)
    private java.util.UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = java.util.UUID.randomUUID();
        }
    }

    // LAZY: quem le o portfolio declara o fetch do dono na query
    // (projecao); EAGER pagava select do dono em toda leitura.
    @OneToOne(fetch = FetchType.LAZY)
    private User owner;

    @Embedded
    private Navbar navbar;

    private String displayName;
    private String headline;

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Column(name = "photo_url")
    private String photoUrl;

    private String accentColor;
    private String headingFont;
    private String bodyFont;
    // Personalizacao avancada (opcional; null = visual padrao no front).
    private String backgroundColor;
    private String textColor;
    private String headingColor;
    private String buttonColor;
    private String buttonTextColor;
    // Colunas prefixadas: a navbar embutida ja tem logo_color/logo_text.
    @Column(name = "pf_logo_color")
    private String logoColor;

    @Column(name = "pf_logo_text")
    private String logoText;
    // Logo em imagem (opcional; null = logo em texto/iniciais).
    @Column(name = "pf_logo_image_url")
    private String logoImageUrl;

    @Column(name = "pf_logo_image_alt")
    private String logoImageAlt;

    @Column(name = "pf_logo_image_height")
    private Integer logoImageHeight;

    @Column(name = "pf_logo_alignment")
    private String logoAlignment;

    private String ctaText;
    // Rotulos editaveis da navbar (opcional; null = texto padrao).
    @Column(name = "pf_nav_projects_label")
    private String navProjectsLabel;

    @Column(name = "pf_nav_posts_label")
    private String navPostsLabel;

    @Column(name = "pf_nav_about_label")
    private String navAboutLabel;

    @Column(name = "pf_nav_contact_label")
    private String navContactLabel;

    private Boolean showNavbar;
    private String heroAlignment;
    private String containerWidth;
    private String sectionSpacing;
    private String borderRadius;
    private String buttonStyle;
    // Ajuste da foto do hero (opcional; null = visual padrao no front).
    // photoZoom: escala 1-3; photoPositionX/Y: left/top em %;
    // photoSize: largura em % do container do hero.
    // Nomes explicitos: a naming strategy padrao geraria
    // photo_positionx/photo_positiony (sem underscore antes do X/Y final),
    // divergindo das colunas criadas pelas migrations V10/V13.
    @Column(name = "photo_zoom")
    private Double photoZoom;

    @Column(name = "photo_position_x")
    private Double photoPositionX;

    @Column(name = "photo_position_y")
    private Double photoPositionY;

    @Column(name = "photo_size")
    private Integer photoSize;
    // Forma da mascara da foto (blob/circle/rounded/arch/rectangle/none)
    // e rotacao em graus (-180..180); null = blob sem rotacao.
    @Column(name = "photo_shape")
    private String photoShape;

    @Column(name = "photo_rotation")
    private Double photoRotation;

    @OneToMany(fetch = FetchType.LAZY, mappedBy = "template", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC")
    private List<PortfolioSection> sections = new ArrayList<>();
}
