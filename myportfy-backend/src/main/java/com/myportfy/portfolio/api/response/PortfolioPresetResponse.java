package com.myportfy.portfolio.api.response;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioPresetResponse {
    private java.util.UUID publicId;

    @NotBlank(message = "Dê um nome ao preset.")
    @Size(max = 80, message = "O nome do preset deve ter no máximo 80 caracteres.")
    private String name;

    @Valid
    @NotNull(message = "A seção do preset é obrigatória.")
    private PortfolioSectionResponse section;
}
