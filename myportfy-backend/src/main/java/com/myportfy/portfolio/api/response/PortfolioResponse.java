package com.myportfy.portfolio.api.response;

import com.myportfy.platform.api.validation.HttpUrl;
import com.myportfy.portfolio.domain.AllowedPortfolioFont;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Conteúdo completo do portfólio de um usuário, como o front consome/salva. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioResponse {
    private java.util.UUID publicId;
    private String username;

    @NotBlank(message = "O nome exibido é obrigatório.")
    @Size(max = 120, message = "O nome exibido deve ter no máximo 120 caracteres.")
    private String displayName;

    @Size(max = 120, message = "A headline deve ter no máximo 120 caracteres.")
    private String headline;

    @Size(max = 8000, message = "A bio deve ter no máximo 2000 caracteres.")
    private String bio;

    @HttpUrl(message = "A URL da foto deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL da foto deve ter no máximo 500 caracteres.")
    private String photoUrl;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor de destaque deve ser um hexadecimal como #5CEBAE.")
    private String accentColor;

    @AllowedPortfolioFont(message = "A fonte dos títulos deve ser uma fonte do catálogo do editor.")
    @Size(max = 50, message = "A fonte dos títulos deve ter no máximo 50 caracteres.")
    private String headingFont;

    @AllowedPortfolioFont(message = "A fonte do texto deve ser uma fonte do catálogo do editor.")
    @Size(max = 50, message = "A fonte do texto deve ter no máximo 50 caracteres.")
    private String bodyFont;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor de fundo deve ser um hexadecimal como #FCFCFC.")
    private String backgroundColor;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor do texto deve ser um hexadecimal como #2F2E41.")
    private String textColor;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor dos títulos deve ser um hexadecimal como #101522.")
    private String headingColor;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor dos botões deve ser um hexadecimal como #5CEBAE.")
    private String buttonColor;

    @Pattern(
            regexp = "^$|^#[0-9a-fA-F]{6}$",
            message = "A cor do texto dos botões deve ser um hexadecimal como #101522.")
    private String buttonTextColor;

    @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "A cor da logo deve ser um hexadecimal como #5CEBAE.")
    private String logoColor;

    @Size(max = 30, message = "O texto da logo deve ter no máximo 30 caracteres.")
    private String logoText;

    @HttpUrl(message = "A URL da logo deve ser uma URL válida começando com http:// ou https://.")
    @Size(max = 500, message = "A URL da logo deve ter no máximo 500 caracteres.")
    private String logoImageUrl;

    @Size(max = 80, message = "O texto alternativo da logo deve ter no máximo 80 caracteres.")
    private String logoImageAlt;

    @Min(value = 24, message = "A altura da logo deve ser no mínimo 24.")
    @Max(value = 96, message = "A altura da logo deve ser no máximo 96.")
    private Integer logoImageHeight;

    @Pattern(regexp = "^$|^(left|center)$", message = "O alinhamento da logo deve ser left ou center.")
    private String logoAlignment;

    @Size(max = 40, message = "O texto do botão de contato deve ter no máximo 40 caracteres.")
    private String ctaText;

    @Size(max = 40, message = "O item Projetos da barra de navegação deve ter no máximo 40 caracteres.")
    private String navProjectsLabel;

    @Size(max = 40, message = "O item Publicações da barra de navegação deve ter no máximo 40 caracteres.")
    private String navPostsLabel;

    @Size(max = 40, message = "O item Sobre da barra de navegação deve ter no máximo 40 caracteres.")
    private String navAboutLabel;

    @Size(max = 40, message = "O item Contato da barra de navegação deve ter no máximo 40 caracteres.")
    private String navContactLabel;

    private Boolean showNavbar;

    @Pattern(regexp = "^$|^(left|center)$", message = "O alinhamento do hero deve ser left ou center.")
    private String heroAlignment;

    @Pattern(regexp = "^$|^(narrow|normal|wide|full)$", message = "A largura do conteúdo é inválida.")
    private String containerWidth;

    @Pattern(regexp = "^$|^(compact|normal|spacious)$", message = "O espaçamento das seções é inválido.")
    private String sectionSpacing;

    @Pattern(regexp = "^$|^(square|rounded|pill)$", message = "O raio das bordas é inválido.")
    private String borderRadius;

    @Pattern(regexp = "^$|^(solid|outline|soft)$", message = "O estilo de botão é inválido.")
    private String buttonStyle;

    @DecimalMin(value = "1.0", message = "O zoom da foto deve ser no mínimo 1.")
    @DecimalMax(value = "3.0", message = "O zoom da foto deve ser no máximo 3.")
    private Double photoZoom;

    @DecimalMin(value = "0.0", message = "A posição horizontal da foto deve ser no mínimo 0.")
    @DecimalMax(value = "100.0", message = "A posição horizontal da foto deve ser no máximo 100.")
    private Double photoPositionX;

    @DecimalMin(value = "-20.0", message = "A posição vertical da foto deve ser no mínimo -20.")
    @DecimalMax(value = "80.0", message = "A posição vertical da foto deve ser no máximo 80.")
    private Double photoPositionY;

    @Min(value = 40, message = "O tamanho da foto deve ser no mínimo 40.")
    @Max(value = 160, message = "O tamanho da foto deve ser no máximo 160.")
    private Integer photoSize;

    @Pattern(regexp = "^$|^(blob|circle|rounded|arch|rectangle|none)$", message = "A forma da foto é inválida.")
    private String photoShape;

    @DecimalMin(value = "-180.0", message = "A rotação da foto deve ser no mínimo -180.")
    @DecimalMax(value = "180.0", message = "A rotação da foto deve ser no máximo 180.")
    private Double photoRotation;
    /** Contadores sociais (somente leitura; ignorados ao salvar). */
    private Long followerCount;

    private Long followingCount;
    /** Quem olha segue o dono (somente leitura; nunca vai ao cache). */
    private Boolean followedByMe;
    /** Quem olha silenciou/bloqueou o dono (só a direção de quem olha). */
    private Boolean mutedByMe;

    private Boolean blockedByMe;

    @Valid
    @Size(max = 20, message = "Um portfólio pode ter no máximo 20 seções.")
    private List<PortfolioSectionResponse> sections = new ArrayList<>();
}
