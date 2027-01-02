package com.myportfy.content.api.response;

import java.util.List;

/** Favoritar/salvos: estado privado de quem salva, sem contador. */
public final class FavoriteResponses {
    private FavoriteResponses() {}

    /** Só o estado: quem chamou já sabe qual post favoritou (#926). */
    public record FavoriteState(boolean favoritedByMe) {}

    /** Página keyset de salvos (sem COUNT, size+1). */
    public record FavoritePage(List<PostResponse> items, String nextCursor) {}
}
