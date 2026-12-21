package com.myportfy.content.api;

import java.util.List;

/** Favoritar/salvos: estado privado de quem salva, sem contador. */
public final class FavoriteDtos {
    private FavoriteDtos() {
    }

    public record FavoriteState(Long postId, boolean favoritedByMe) {
    }

    /** Página keyset de salvos (sem COUNT, size+1). */
    public record FavoritePage(List<PostGetDto> items, String nextCursor) {
    }
}
