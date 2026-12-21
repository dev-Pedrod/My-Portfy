package com.myportfy.portfolio.domain;
import com.myportfy.shared.domain.DomainEntity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.myportfy.portfolio.domain.SectionType;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/** Seção ordenável do portfólio de um usuário (hero, sobre, projetos, ...). */
@Entity(name = "_portfolio_section")
@Getter @Setter
@AllArgsConstructor
@NoArgsConstructor
@SQLRestriction("disabled_at is null")
public class PortfolioSection extends DomainEntity {

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    private Template template;

    @Enumerated(EnumType.STRING)
    @Column(name = "section_type")
    private SectionType type;

    private String title;

    @Column(columnDefinition = "TEXT")
    private String text;

    private Boolean visible;

    @Column(name = "sort_order")
    private Integer sortOrder;

    // Estilo de exibição dos itens (opcional; null = visual padrão).
    private String itemLayout;
    private String itemBackgroundColor;
    private String itemTextColor;
    private String itemBorderColor;
    private String itemSize;
    private String itemSpacing;
    // Links sociais (contatos): icon | icon-text; null = só ícone.
    private String socialDisplay;
    // Alinhamento do texto da secao: left | center | right | justify; null = padrao.
    private String textAlignment;
    // Alinhamento do titulo da secao, independente do texto; null = herda o padrao.
    private String titleAlignment;
    // Largura da caixa de titulo/texto em % da secao (40-100); null = padrao.
    private Integer titleWidthPercent;
    private Integer textWidthPercent;

    // BatchSize é a rede de segurança para qualquer caminho que toque
    // nos itens sem a query em lote do TemplateRepository (ex.: leitura
    // da entidade): inicializa os itens de até 20 seções (máximo de um
    // portfólio) numa query só, em vez de uma por seção.
    @BatchSize(size = 20)
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "_portfolio_section_items",
            joinColumns = @JoinColumn(name = "section_id"))
    @OrderBy("sortOrder ASC")
    private List<PortfolioItem> items = new ArrayList<>();

    public PortfolioSection(SectionType type, String title, String text,
                            Boolean visible, Integer sortOrder) {
        this.type = type;
        this.title = title;
        this.text = text;
        this.visible = visible;
        this.sortOrder = sortOrder;
    }
}
