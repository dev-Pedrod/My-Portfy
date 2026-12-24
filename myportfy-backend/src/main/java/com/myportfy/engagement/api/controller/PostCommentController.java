package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.request.CommentRequest;
import com.myportfy.engagement.api.request.CommentUpdateRequest;
import com.myportfy.engagement.api.request.ReactionRequest;
import com.myportfy.engagement.api.response.CommentReactionResponse;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.application.CommentImageUpload;
import com.myportfy.engagement.application.CommentQueries;
import com.myportfy.engagement.application.CommentReactions;
import com.myportfy.engagement.application.PostCommentService;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/posts/{postId}/comments")
public class PostCommentController {
    private final PostCommentService service;
    private final CommentQueries queries;
    private final CommentReactions reactions;
    private final CommentImageUpload imageUpload;

    public PostCommentController(
            PostCommentService s, CommentQueries queries, CommentReactions reactions, CommentImageUpload imageUpload) {
        service = s;
        this.queries = queries;
        this.reactions = reactions;
        this.imageUpload = imageUpload;
    }

    @GetMapping
    public ResponseEntity<CursorPage<CommentResponse>> roots(
            @PathVariable String postId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) String sort) {
        return ResponseEntity.ok(queries.roots(service.resolvePostId(postId), cursor, limit, sort));
    }

    @GetMapping("/{commentId}/replies")
    public ResponseEntity<CursorPage<CommentResponse>> replies(
            @PathVariable String postId,
            @PathVariable String commentId,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(queries.replies(
                service.resolvePostId(postId), service.resolveCommentIdLenient(commentId), cursor, limit));
    }

    @PostMapping
    public ResponseEntity<CommentResponse> create(
            @PathVariable String postId, @Valid @RequestBody CommentRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(service.resolvePostId(postId), body));
    }

    @PutMapping("/{commentId}")
    public ResponseEntity<CommentResponse> update(
            @PathVariable String postId,
            @PathVariable String commentId,
            @Valid @RequestBody CommentUpdateRequest body) {
        return ResponseEntity.ok(
                service.update(service.resolvePostId(postId), service.resolveCommentId(commentId), body));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<Void> delete(@PathVariable String postId, @PathVariable String commentId) {
        service.delete(service.resolvePostId(postId), service.resolveCommentId(commentId));
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{commentId}/reactions/me")
    public ResponseEntity<CommentReactionResponse> react(
            @PathVariable String postId,
            @PathVariable String commentId,
            @RequestBody(required = false) ReactionRequest body) {
        return ResponseEntity.ok(reactions.react(
                service.resolvePostId(postId), service.resolveCommentId(commentId), body == null ? null : body.type()));
    }

    @DeleteMapping("/{commentId}/reactions/me")
    public ResponseEntity<CommentReactionResponse> unreact(
            @PathVariable String postId, @PathVariable String commentId) {
        return ResponseEntity.ok(reactions.unreact(service.resolvePostId(postId), service.resolveCommentId(commentId)));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<java.util.Map<String, String>> uploadImage(
            @PathVariable String postId, @RequestParam("file") org.springframework.web.multipart.MultipartFile file) {
        return ResponseEntity.ok(java.util.Map.of("url", imageUpload.uploadImage(service.resolvePostId(postId), file)));
    }
}
