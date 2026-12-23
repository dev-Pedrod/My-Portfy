package com.myportfy.social.api.controller;

import com.myportfy.social.api.response.FollowResponses.FollowState;
import com.myportfy.social.application.FollowService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Seguidores: seguir/deixar de seguir (autenticado, e-mail
 * confirmado, rate limit por conta). As listas de
 * seguidores/seguindo foram removidas na #498 (sem chamador no
 * front); as contagens seguem na projeção do perfil.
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
}
