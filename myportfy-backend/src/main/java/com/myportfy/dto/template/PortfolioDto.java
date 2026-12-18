package com.myportfy.dto.template;

import com.myportfy.utils.validators.HttpUrl;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

/** Conteúdo completo do portfólio de um usuário, como o front consome/salva. */
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioDto {
    private Long id;
    private String username;
    @NotBlank(message = "O nome exibido é obrigatório.")
    @Size(max = 120, message = "O nome exibido deve ter no máximo 120 caracteres.")
    private String displayName;
    @Size(max = 120, message = "A headline deve ter no máximo 120 caracteres.")
    private String headline;
    @Size(max = 2000, message = "A bio deve ter no máximo 2000 caracteres.")
    private String bio;
    @HttpUrl(message = "A URL da foto deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL da foto deve ter no máximo 500 caracteres.")
    private String photoUrl;
    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor de destaque deve ser um hexadecimal como #5CEBAE.")
    private String accentColor;
    @Size(max = 50, message = "A fonte dos títulos deve ter no máximo 50 caracteres.")
    private String headingFont;
    @Size(max = 50, message = "A fonte do texto deve ter no máximo 50 caracteres.")
    private String bodyFont;
    @Valid
    @Size(max = 20, message = "Um portfólio pode ter no máximo 20 seções.")
    private List<PortfolioSectionDto> sections = new ArrayList<>();
}
