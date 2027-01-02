package com.myportfy.social.api.controller;

import com.myportfy.social.api.response.FollowResponses.FollowPage;
import com.myportfy.social.application.FollowService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Seguidores: listas públicas keyset (seguir/desseguir é só pelo
 * lote, {@code POST /users/follows/batch} — os unitários saíram na
 * #793). As listas carregam {@code followedByMe} de quem olha,
 * então o cache HTTP é privado e curto, nunca compartilhado.
 */
@RestController
@RequestMapping("/users/{username}")
public class FollowController {

    private final FollowService followService;

    public FollowController(FollowService followService) {
        this.followService = followService;
    }

    @GetMapping("/followers")
    public ResponseEntity<FollowPage> followers(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(followService.followers(username, cursor, size));
    }

    @GetMapping("/following")
    public ResponseEntity<FollowPage> following(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(followService.following(username, cursor, size));
    }
}
