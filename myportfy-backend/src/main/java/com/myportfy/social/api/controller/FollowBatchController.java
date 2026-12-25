package com.myportfy.social.api.controller;

import com.myportfy.social.api.request.FollowBatchRequest;
import com.myportfy.social.api.response.FollowBatchResponse;
import com.myportfy.social.application.ApplyFollowBatch;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lote de seguir (#791): o cliente manda o estado desejado por
 * pessoa (seguindo ou não) e recebe o resultado por item — item
 * descartado não derruba o lote. Lote separado do de reações, com
 * fila e bucket próprios.
 */
@RestController
@RequestMapping("/users/follows")
public class FollowBatchController {

    private final ApplyFollowBatch batch;

    public FollowBatchController(ApplyFollowBatch batch) {
        this.batch = batch;
    }

    @PostMapping("/batch")
    public ResponseEntity<FollowBatchResponse> apply(@RequestBody(required = false) FollowBatchRequest request) {
        return ResponseEntity.ok(batch.apply(request));
    }
}
