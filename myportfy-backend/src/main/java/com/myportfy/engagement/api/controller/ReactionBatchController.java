package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.request.ReactionBatchRequest;
import com.myportfy.engagement.api.response.ReactionBatchResponse;
import com.myportfy.engagement.application.ApplyReactionBatch;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lote de reações (#787): o cliente manda o estado desejado por
 * alvo (post ou comentário) e recebe o resultado por item — item
 * descartado não derruba o lote.
 */
@RestController
@RequestMapping("/posts/reactions")
public class ReactionBatchController {

    private final ApplyReactionBatch batch;

    public ReactionBatchController(ApplyReactionBatch batch) {
        this.batch = batch;
    }

    @PostMapping("/batch")
    public ResponseEntity<ReactionBatchResponse> apply(@RequestBody(required = false) ReactionBatchRequest request) {
        return ResponseEntity.ok(batch.apply(request));
    }
}
