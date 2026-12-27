package com.myportfy.portfolio.api.response;

import com.myportfy.portfolio.domain.SectionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioSectionResponse {

    @NotNull(message = "O tipo da seção é obrigatório.")
    private SectionType type;

    @Size(max = 120, message = "O título da seção deve ter no máximo 120 caracteres.")
    private String title;

    @Size(max = 2000, message = "O texto da seção deve ter no máximo 2000 caracteres.")
    private String text;

    private Boolean visible;

    /**
     * Interno (pipeline de salvamento: ordem recalculada no
     * servidor); nunca serializado (#926) — o front ordena pelos
     * índices dos arrays e nenhuma tela lê o campo.
     */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Integer sortOrder;

    @Pattern(regexp = "chips|list|cards", message = "Formato de exibição inválido.")
    private String itemLayout;

    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Cor de fundo do item inválida.")
    private String itemBackgroundColor;

    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Cor de texto do item inválida.")
    private String itemTextColor;

    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Cor de borda do item inválida.")
    private String itemBorderColor;

    @Pattern(regexp = "small|normal|large", message = "Tamanho do item inválido.")
    private String itemSize;

    @Pattern(regexp = "compact|normal|spacious", message = "Espaçamento do item inválido.")
    private String itemSpacing;

    @Pattern(regexp = "icon|icon-text", message = "Exibição dos links sociais inválida.")
    private String socialDisplay;

    @Pattern(regexp = "left|center|right|justify", message = "Alinhamento do texto inválido.")
    private String textAlignment;

    @Pattern(regexp = "left|center|right|justify", message = "Alinhamento do título inválido.")
    private String titleAlignment;

    @Min(value = 40, message = "A largura do título deve ser de 40% a 100%.")
    @Max(value = 100, message = "A largura do título deve ser de 40% a 100%.")
    private Integer titleWidthPercent;

    @Min(value = 40, message = "A largura do texto deve ser de 40% a 100%.")
    @Max(value = 100, message = "A largura do texto deve ser de 40% a 100%.")
    private Integer textWidthPercent;

    @Valid
    @Size(max = 30, message = "Uma seção pode ter no máximo 30 itens.")
    private List<PortfolioItemResponse> items = new ArrayList<>();
}
