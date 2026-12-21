package com.myportfy.moderation.api;

import com.myportfy.moderation.api.ModerationDtos.ModerationActionRequest;
import com.myportfy.moderation.api.ModerationDtos.ModerationCaseDto;
import com.myportfy.moderation.api.ModerationDtos.ModerationCasePage;
import com.myportfy.moderation.api.ModerationDtos.ModerationLogDto;
import com.myportfy.moderation.api.ModerationDtos.ReportReceipt;
import com.myportfy.moderation.api.ModerationDtos.ReportRequest;
import com.myportfy.moderation.application.ModerationService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Denúncia (autenticado, e-mail confirmado, rate limit) e fila de
 * moderação (só admin). Respostas privadas, nunca cacheadas.
 */
@RestController
public class ModerationController {

    private final ModerationService moderation;

    public ModerationController(ModerationService moderation) {
        this.moderation = moderation;
    }

    @PostMapping("/reports")
    public ResponseEntity<ReportReceipt> report(
            @Valid @RequestBody ReportRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(moderation.report(request));
    }

    @DeleteMapping("/reports/{id}")
    public ResponseEntity<Void> withdraw(@PathVariable long id) {
        moderation.withdraw(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/moderation/cases")
    public ResponseEntity<ModerationCasePage> queue(
            @RequestParam(name = "cursor", required = false) String cursor,
            @RequestParam(name = "size", required = false) Integer size,
            @RequestParam(name = "hidden", required = false)
            Boolean hidden) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(moderation.queue(
                        cursor, size, Boolean.TRUE.equals(hidden)));
    }

    @GetMapping("/moderation/cases/{id}/log")
    public ResponseEntity<List<ModerationLogDto>> caseLog(
            @PathVariable long id) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(moderation.caseLog(id));
    }

    @PostMapping("/moderation/cases/{id}/dismiss")
    public ResponseEntity<ModerationCaseDto> dismiss(
            @PathVariable long id,
            @Valid @RequestBody(required = false)
            ModerationActionRequest request) {
        return ResponseEntity.ok(moderation.dismiss(
                id, request == null ? null : request.reason()));
    }

    @PostMapping("/moderation/cases/{id}/hide")
    public ResponseEntity<ModerationCaseDto> hide(
            @PathVariable long id,
            @Valid @RequestBody(required = false)
            ModerationActionRequest request) {
        return ResponseEntity.ok(moderation.hide(
                id, request == null ? null : request.reason()));
    }

    @PostMapping("/moderation/cases/{id}/remove")
    public ResponseEntity<ModerationCaseDto> remove(
            @PathVariable long id,
            @Valid @RequestBody(required = false)
            ModerationActionRequest request) {
        return ResponseEntity.ok(moderation.remove(
                id, request == null ? null : request.reason()));
    }

    @PostMapping("/moderation/cases/{id}/restore")
    public ResponseEntity<ModerationCaseDto> restore(
            @PathVariable long id,
            @Valid @RequestBody(required = false)
            ModerationActionRequest request) {
        return ResponseEntity.ok(moderation.restore(
                id, request == null ? null : request.reason()));
    }
}
