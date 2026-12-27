package com.myportfy.search.api.response;

import java.util.List;

/**
 * Página sem COUNT: {@code hasNext} vem de buscar size+1 linhas. O
 * {@code size} pedido não viaja na resposta (#926): quem chamou o
 * informou e a tela pagina por {@code page}/{@code hasNext}.
 */
public record SearchPage<T>(List<T> content, int page, boolean hasNext) {
    public static <T> SearchPage<T> empty(int page) {
        return new SearchPage<>(List.of(), page, false);
    }
}
