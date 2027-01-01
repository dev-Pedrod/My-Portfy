package com.myportfy.search.infrastructure;

import com.myportfy.shared.text.AccentFold;
import org.hibernate.boot.model.FunctionContributions;
import org.hibernate.boot.model.FunctionContributor;
import org.hibernate.type.StandardBasicTypes;

/**
 * Registra a função JPQL {@code accent_fold(coluna)} da busca, que
 * renderiza {@code translate(lower(coluna), '<acentuados>', '<base>')}
 * no SQL. A função existe por dois motivos: o retorno tipado como
 * string deixa o {@code like} da JPQL válido sem {@code cast}, e o
 * texto da consulta fica curto: a expressão inline repetida por
 * coluna inchava o parse ANTLR das JPQL grandes da busca e estourou
 * o heap da sonda de memória do cache de planos (#1106, ver
 * {@code SearchParseCacheMemoryTest}). Registrada via
 * {@code META-INF/services}, vale para qualquer SessionFactory do
 * processo, com ou sem Spring.
 */
public class AccentFoldFunctionContributor implements FunctionContributor {

    @Override
    public void contributeFunctions(FunctionContributions functionContributions) {
        functionContributions
                .getFunctionRegistry()
                .registerPattern(
                        "accent_fold",
                        "translate(lower(?1), '" + AccentFold.ACCENTED_CHARS + "', '" + AccentFold.BASE_CHARS + "')",
                        functionContributions
                                .getTypeConfiguration()
                                .getBasicTypeRegistry()
                                .resolve(StandardBasicTypes.STRING));
    }
}
