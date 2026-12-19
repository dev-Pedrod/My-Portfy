package com.myportfy.portfolio.api;

import com.myportfy.portfolio.domain.SectionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioSectionDto {
    private Long id;
    @NotNull(message = "O tipo da seção é obrigatório.")
    private SectionType type;
    @Size(max = 120, message = "O título da seção deve ter no máximo 120 caracteres.")
    private String title;
    @Size(max = 2000, message = "O texto da seção deve ter no máximo 2000 caracteres.")
    private String text;
    private Boolean visible;
    private Integer sortOrder;
    @Valid
    @Size(max = 30, message = "Uma seção pode ter no máximo 30 itens.")
    private List<PortfolioItemDto> items = new ArrayList<>();
}
