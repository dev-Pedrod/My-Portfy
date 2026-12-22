package com.myportfy.engagement.api;

import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.engagement.application.PostReactionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/posts/{postId}/reactions")
public class PostReactionController {
    private final PostReactionService service;

    public PostReactionController(PostReactionService s) {
        service = s;
    }

    @PutMapping("/me")
    public ResponseEntity<ReactionResponse> react(
            @PathVariable Long postId, @RequestBody(required = false) ReactionRequest body) {
        return ResponseEntity.ok(service.react(postId, body == null ? null : body.type()));
    }

    @DeleteMapping("/me")
    public ResponseEntity<ReactionResponse> unreact(
            @PathVariable Long postId, @RequestParam(required = false) String type) {
        return ResponseEntity.ok(service.unreact(postId, type));
    }

    @GetMapping
    public ResponseEntity<CursorPage<ReactionUserDto>> list(
            @PathVariable Long postId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(service.list(postId, cursor, limit));
    }
}
