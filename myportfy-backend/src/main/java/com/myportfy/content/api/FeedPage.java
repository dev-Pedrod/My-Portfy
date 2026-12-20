package com.myportfy.content.api;

import java.util.List;

/**
 * Página do feed por cursor (keyset), sem COUNT: {@code nextCursor}
 * null = acabou. {@code content} mantém o nome do contrato anterior
 * (Page do Spring) para o front só trocar o tipo, não o consumo.
 */
public record FeedPage(List<PostGetDto> content, String nextCursor,
                       int size, int numberOfElements,
                       boolean first, boolean last, boolean empty) {

    public static FeedPage of(List<PostGetDto> content, String nextCursor,
                              int size, boolean first) {
        return new FeedPage(content, nextCursor, size, content.size(),
                first, nextCursor == null, content.isEmpty());
    }
}
