package com.myportfy.content.api.response;

import java.util.List;

/** Favoritar/salvos: estado privado de quem salva, sem contador. */
public final class FavoriteResponses {
    private FavoriteResponses() {}

    public record FavoriteState(java.util.UUID postPublicId, boolean favoritedByMe) {}

    /** Página keyset de salvos (sem COUNT, size+1). */
    public record FavoritePage(List<PostResponse> items, String nextCursor) {}
}
