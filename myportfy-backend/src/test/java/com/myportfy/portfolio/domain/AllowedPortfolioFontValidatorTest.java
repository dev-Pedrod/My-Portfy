package com.myportfy.portfolio.domain;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AllowedPortfolioFontValidatorTest {

    private final AllowedPortfolioFontValidator validator =
            new AllowedPortfolioFontValidator();

    @Test
    void aceitaCatalogoDoEditorENuloVazio() {
        assertTrue(validator.isValid("Montserrat", null));
        assertTrue(validator.isValid("Playfair Display", null));
        assertTrue(validator.isValid("Ubuntu", null));
        assertTrue(validator.isValid("Source Code Pro", null));
        assertTrue(validator.isValid(null, null));
        assertTrue(validator.isValid("", null));
    }

    @Test
    void rejeitaFonteInventadaEPayloadCss() {
        assertFalse(validator.isValid("Fonte Inventada", null));
        assertFalse(validator.isValid("x; } body { display:none", null));
        assertFalse(validator.isValid("Montserrat, sans-serif", null));
    }
}
