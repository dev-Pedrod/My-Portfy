package com.myportfy.engagement.api;

import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.engagement.application.PostCommentService;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/posts/{postId}/comments")
public class PostCommentController {
    private final PostCommentService service;

    public PostCommentController(PostCommentService s) {
        service = s;
    }

    @GetMapping
    public ResponseEntity<CursorPage<CommentDto>> roots(
            @PathVariable Long postId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) String sort) {
        return ResponseEntity.ok(service.roots(postId, cursor, limit, sort));
    }

    @GetMapping("/{commentId}/replies")
    public ResponseEntity<CursorPage<CommentDto>> replies(
            @PathVariable Long postId,
            @PathVariable Long commentId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(service.replies(postId, commentId, cursor, limit));
    }

    @PostMapping
    public ResponseEntity<CommentDto> create(@PathVariable Long postId, @Valid @RequestBody CommentRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(postId, body));
    }

    @PutMapping("/{commentId}")
    public ResponseEntity<CommentDto> update(
            @PathVariable Long postId, @PathVariable Long commentId, @Valid @RequestBody CommentUpdateRequest body) {
        return ResponseEntity.ok(service.update(postId, commentId, body));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<Void> delete(@PathVariable Long postId, @PathVariable Long commentId) {
        service.delete(postId, commentId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{commentId}/reactions/me")
    public ResponseEntity<CommentReactionResponse> react(
            @PathVariable Long postId,
            @PathVariable Long commentId,
            @RequestBody(required = false) ReactionRequest body) {
        return ResponseEntity.ok(service.react(postId, commentId, body == null ? null : body.type()));
    }

    @DeleteMapping("/{commentId}/reactions/me")
    public ResponseEntity<CommentReactionResponse> unreact(@PathVariable Long postId, @PathVariable Long commentId) {
        return ResponseEntity.ok(service.unreact(postId, commentId));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<java.util.Map<String, String>> uploadImage(
            @PathVariable Long postId, @RequestParam("file") org.springframework.web.multipart.MultipartFile file) {
        return ResponseEntity.ok(java.util.Map.of("url", service.uploadImage(postId, file)));
    }
}
