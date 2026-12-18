package com.myportfy.domain;

import com.myportfy.dto.template.NavbarDto;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/**
 * Portfólio de um usuário: conteúdo exibido (nome, headline, bio, foto),
 * tema (cor de destaque e fontes) e as seções ordenáveis. Um por usuário.
 */
@Entity(name = "_template")
@Getter @Setter
@AllArgsConstructor
@NoArgsConstructor
@SQLRestriction("disabled_at is null")
public class Template extends DomainEntity {
    @OneToOne
    private User owner;
    @Embedded
    private NavbarDto navbar;

    private String displayName;
    private String headline;
    @Column(columnDefinition = "TEXT")
    private String bio;
    @Column(name = "photo_url")
    private String photoUrl;
    private String accentColor;
    private String headingFont;
    private String bodyFont;

    @OneToMany(mappedBy = "template", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC")
    private List<PortfolioSection> sections = new ArrayList<>();
}
