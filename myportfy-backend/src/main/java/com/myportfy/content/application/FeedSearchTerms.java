package com.myportfy.content.application;

import com.myportfy.shared.text.AccentFold;

/** Normalização de termos de busca/categoria do feed. */
final class FeedSearchTerms {

    private FeedSearchTerms() {}

    /**
     * Termo em minúsculas, sem acento (#1200: a coluna vai dobrada
     * na consulta, como na busca global da #1195) e com curingas do
     * LIKE escapados; vazio vira nulo.
     */
    static String normalizeSearch(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        return AccentFold.foldTerm(search.trim())
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    static String normalizeCategoryName(String categoryName) {
        if (categoryName == null || categoryName.isBlank()) {
            return null;
        }
        return categoryName.trim().toLowerCase();
    }
}
