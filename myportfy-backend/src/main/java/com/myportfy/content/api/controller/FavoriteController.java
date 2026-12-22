package com.myportfy.content.api.controller;

import com.myportfy.content.api.response.FavoriteResponses.FavoritePage;
import com.myportfy.content.api.response.FavoriteResponses.FavoriteState;
import com.myportfy.content.application.FavoriteService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Favoritar e tela de salvos. Tudo autenticado e privado: cache
 * HTTP nunca compartilhado.
 */
@RestController
public class FavoriteController {

    private final FavoriteService favorites;

    public FavoriteController(FavoriteService favorites) {
        this.favorites = favorites;
    }

    @PutMapping("/posts/{id}/favorite")
    public ResponseEntity<FavoriteState> favorite(@PathVariable long id) {
        return ResponseEntity.ok(favorites.favorite(id));
    }

    @DeleteMapping("/posts/{id}/favorite")
    public ResponseEntity<FavoriteState> unfavorite(@PathVariable long id) {
        return ResponseEntity.ok(favorites.unfavorite(id));
    }

    @GetMapping("/posts/favorites")
    public ResponseEntity<FavoritePage> favorites(
            @RequestParam(required = false) String cursor, @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(favorites.favorites(cursor, size));
    }
}
