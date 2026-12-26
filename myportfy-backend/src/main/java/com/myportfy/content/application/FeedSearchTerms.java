package com.myportfy.content.application;

/** Normalização de termos de busca/categoria do feed. */
final class FeedSearchTerms {

    private FeedSearchTerms() {}

    /** Termo em minúsculas e com curingas do LIKE escapados; vazio vira nulo. */
    static String normalizeSearch(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        return search.trim()
                .toLowerCase()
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
