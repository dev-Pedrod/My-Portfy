package com.myportfy.content.api.response;

import java.util.List;

/**
 * Página do feed por cursor (keyset), sem COUNT: {@code nextCursor}
 * null = acabou. Só o que o front consome: {@code content} +
 * {@code nextCursor} (os campos de compatibilidade com o Page do
 * Spring — size/numberOfElements/first/last/empty — saíram na #613).
 */
public record FeedPage(List<PostResponse> content, String nextCursor) {

    public static FeedPage of(List<PostResponse> content, String nextCursor) {
        return new FeedPage(content, nextCursor);
    }
}
