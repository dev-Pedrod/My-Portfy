package com.myportfy.portfolio.domain;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.Set;

/**
 * Catálogo de fontes aceito na escrita, espelhando o editor: as 20
 * fontes do portfólio (theme.ts PORTFOLIO_FONTS) mais Source Code Pro
 * e Ubuntu, que o editor da navbar também oferece. Ao adicionar fonte
 * no front, adicionar aqui também.
 */
public class AllowedPortfolioFontValidator implements ConstraintValidator<AllowedPortfolioFont, String> {

    static final Set<String> ALLOWED = Set.of(
            "Montserrat",
            "Open Sans",
            "Poppins",
            "Inter",
            "Roboto",
            "Lato",
            "Playfair Display",
            "Merriweather",
            "Space Grotesk",
            "DM Sans",
            "Work Sans",
            "Raleway",
            "Nunito",
            "Source Sans 3",
            "Rubik",
            "Archivo",
            "Libre Baskerville",
            "Cormorant Garamond",
            "JetBrains Mono",
            "Bebas Neue",
            "Source Code Pro",
            "Ubuntu");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        return value == null || value.isBlank() || ALLOWED.contains(value);
    }
}
