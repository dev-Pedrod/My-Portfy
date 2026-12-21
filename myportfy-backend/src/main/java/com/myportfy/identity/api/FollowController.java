package com.myportfy.identity.api;

import com.myportfy.identity.api.FollowDtos.FollowPage;
import com.myportfy.identity.api.FollowDtos.FollowState;
import com.myportfy.identity.application.FollowService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Seguidores: seguir/deixar de seguir (autenticado, e-mail
 * confirmado, rate limit por conta) e listas públicas keyset.
 * As listas carregam {@code followedByMe} de quem olha, então o
 * cache HTTP é privado e curto, nunca compartilhado.
 */
@RestController
@RequestMapping("/users/{username}")
public class FollowController {

    private final FollowService followService;

    public FollowController(FollowService followService) {
        this.followService = followService;
    }

    @PutMapping("/follow")
    public ResponseEntity<FollowState> follow(@PathVariable String username) {
        return ResponseEntity.ok(followService.follow(username));
    }

    @DeleteMapping("/follow")
    public ResponseEntity<FollowState> unfollow(@PathVariable String username) {
        return ResponseEntity.ok(followService.unfollow(username));
    }

    @GetMapping("/followers")
    public ResponseEntity<FollowPage> followers(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(30)).cachePrivate())
                .body(followService.followers(username, cursor, size));
    }

    @GetMapping("/following")
    public ResponseEntity<FollowPage> following(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(30)).cachePrivate())
                .body(followService.following(username, cursor, size));
    }
}
