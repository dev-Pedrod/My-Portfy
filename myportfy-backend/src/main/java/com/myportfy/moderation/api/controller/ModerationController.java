package com.myportfy.moderation.api.controller;

import com.myportfy.moderation.api.request.ModerationActionRequest;
import com.myportfy.moderation.api.request.ReportRequest;
import com.myportfy.moderation.api.response.ModerationCasePage;
import com.myportfy.moderation.api.response.ModerationLogResponse;
import com.myportfy.moderation.api.response.MyReportResponse;
import com.myportfy.moderation.application.ModerationQueue;
import com.myportfy.moderation.application.ModerationService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Denúncia (autenticado, e-mail confirmado, rate limit) e fila de
 * moderação (só admin). Respostas privadas, nunca cacheadas.
 */
@RestController
public class ModerationController {

    private final ModerationService moderation;
    private final ModerationQueue queue;

    public ModerationController(ModerationService moderation, ModerationQueue queue) {
        this.moderation = moderation;
        this.queue = queue;
    }

    /** Denúncia criada: 204 sem corpo — o recibo não tinha consumidor. */
    @PostMapping("/reports")
    public ResponseEntity<Void> report(@Valid @RequestBody ReportRequest request) {
        moderation.report(request);
        return ResponseEntity.noContent()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .build();
    }

    @DeleteMapping("/reports/{id}")
    public ResponseEntity<Void> withdraw(@PathVariable String id) {
        moderation.withdraw(id);
        return ResponseEntity.noContent().build();
    }

    /** Denúncias do próprio usuário (Configurações, #757). */
    @GetMapping("/reports/me")
    public ResponseEntity<List<MyReportResponse>> myReports() {
        return ResponseEntity.ok(moderation.myReports());
    }

    @GetMapping("/moderation/cases")
    public ResponseEntity<ModerationCasePage> queue(
            @RequestParam(name = "cursor", required = false) String cursor,
            @RequestParam(name = "size", required = false) Integer size,
            @RequestParam(name = "hidden", required = false) Boolean hidden) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(queue.queue(cursor, size, Boolean.TRUE.equals(hidden)));
    }

    @GetMapping("/moderation/cases/{id}/log")
    public ResponseEntity<List<ModerationLogResponse>> caseLog(@PathVariable String id) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(queue.caseLog(id));
    }

    /** Ações sobre o caso: 204 sem corpo, como a criação da denúncia (#926). */
    @PostMapping("/moderation/cases/{id}/dismiss")
    public ResponseEntity<Void> dismiss(
            @PathVariable String id, @Valid @RequestBody(required = false) ModerationActionRequest request) {
        moderation.dismiss(id, request == null ? null : request.reason());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/moderation/cases/{id}/hide")
    public ResponseEntity<Void> hide(
            @PathVariable String id, @Valid @RequestBody(required = false) ModerationActionRequest request) {
        moderation.hide(id, request == null ? null : request.reason());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/moderation/cases/{id}/remove")
    public ResponseEntity<Void> remove(
            @PathVariable String id, @Valid @RequestBody(required = false) ModerationActionRequest request) {
        moderation.remove(id, request == null ? null : request.reason());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/moderation/cases/{id}/restore")
    public ResponseEntity<Void> restore(
            @PathVariable String id, @Valid @RequestBody(required = false) ModerationActionRequest request) {
        moderation.restore(id, request == null ? null : request.reason());
        return ResponseEntity.noContent().build();
    }
}
