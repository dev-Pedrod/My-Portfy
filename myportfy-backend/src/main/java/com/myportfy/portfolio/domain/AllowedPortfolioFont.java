package com.myportfy.portfolio.domain;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Fonte opcional do portfólio/navbar: nula/vazia é válida (visual
 * padrão); quando preenchida, precisa estar no catálogo que o editor
 * oferece. Valor antigo fora do catálogo continua legível (o front
 * cai no padrão), mas escrita nova com fonte inventada é rejeitada —
 * nome de fonte livre viraria CSS livre no portfólio público.
 */
@Documented
@Constraint(validatedBy = AllowedPortfolioFontValidator.class)
@Target({ElementType.FIELD, ElementType.METHOD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface AllowedPortfolioFont {
    String message() default "Escolha uma fonte do catálogo do editor.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
