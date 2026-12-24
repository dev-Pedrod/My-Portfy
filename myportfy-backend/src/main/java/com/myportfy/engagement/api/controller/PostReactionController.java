package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.request.ReactionRequest;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.api.response.ReactionResponse;
import com.myportfy.engagement.api.response.ReactionUserResponse;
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
            @PathVariable String postId, @RequestBody(required = false) ReactionRequest body) {
        return ResponseEntity.ok(service.react(service.resolvePostId(postId), body == null ? null : body.type()));
    }

    @DeleteMapping("/me")
    public ResponseEntity<ReactionResponse> unreact(
            @PathVariable String postId, @RequestParam(required = false) String type) {
        return ResponseEntity.ok(service.unreact(service.resolvePostId(postId), type));
    }

    @GetMapping
    public ResponseEntity<CursorPage<ReactionUserResponse>> list(
            @PathVariable String postId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(service.list(service.resolvePostId(postId), cursor, limit));
    }
}
