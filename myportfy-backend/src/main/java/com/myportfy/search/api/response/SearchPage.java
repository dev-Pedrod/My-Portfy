package com.myportfy.search.api.response;

import java.util.List;

/** Página sem COUNT: {@code hasNext} vem de buscar size+1 linhas. */
public record SearchPage<T>(List<T> content, int page, int size, boolean hasNext) {
    public static <T> SearchPage<T> empty(int page, int size) {
        return new SearchPage<>(List.of(), page, size, false);
    }
}
