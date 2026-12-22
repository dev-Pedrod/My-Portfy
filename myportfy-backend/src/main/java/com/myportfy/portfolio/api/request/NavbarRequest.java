package com.myportfy.portfolio.api.request;

import com.myportfy.portfolio.domain.AllowedPortfolioFont;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.FetchType;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class NavbarRequest {
    @Length(max = 16, message = "O tamanho máximo é de 16 caracteres.")
    private String background;

    private Boolean hasBackground;
    private Boolean shadow;
    private String navJustifyContent;
    private Boolean border;

    @Length(max = 16, message = "O tamanho máximo é de 16 caracteres.")
    private String navTextColor;

    @Length(max = 16, message = "O tamanho máximo é de 16 caracteres.")
    private String linkBorderColor;

    private Boolean linkBold;
    private Boolean linkItalic;

    @AllowedPortfolioFont(message = "A fonte dos links deve ser uma fonte do catálogo do editor.")
    private String linkFont;

    private Integer linkSize;

    @Column(columnDefinition = "TEXT") // Base64
    private String logoImg;

    @Length(max = 16, message = "O tamanho máximo é de 16 caracteres.")
    private String logoText;

    @AllowedPortfolioFont(message = "A fonte da logo deve ser uma fonte do catálogo do editor.")
    private String logoFont;

    private Boolean logoBold;
    private Boolean logoItalic;

    @Length(max = 16, message = "O tamanho máximo é de 16 caracteres.")
    private String logoColor;

    private Integer logoSize;

    @ElementCollection(fetch = FetchType.LAZY)
    @Size(max = 20, message = "A navbar aceita no máximo 20 itens.")
    private List<@Length(max = 60, message = "Cada item da navbar deve ter no máximo 60 caracteres.") String> sections =
            new ArrayList<>();
}
