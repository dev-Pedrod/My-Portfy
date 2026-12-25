package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.api.response.ReactionUserResponse;
import com.myportfy.engagement.application.PostReactionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Leitura das reações do post (quem reagiu). A escrita é só pelo
 * lote (#787); os endpoints unitários de escrita saíram na #789.
 */
@RestController
@RequestMapping("/posts/{postId}/reactions")
public class PostReactionController {
    private final PostReactionService service;

    public PostReactionController(PostReactionService s) {
        service = s;
    }

    @GetMapping
    public ResponseEntity<CursorPage<ReactionUserResponse>> list(
            @PathVariable String postId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(service.list(postId, cursor, limit));
    }
}
