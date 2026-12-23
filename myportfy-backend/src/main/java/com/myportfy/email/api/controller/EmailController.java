package com.myportfy.email.api.controller;

import com.myportfy.email.api.response.EmailResponse;
import com.myportfy.email.application.EmailService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/emails")
public class EmailController {

    private final EmailService emailService;

    public EmailController(EmailService emailService) {
        this.emailService = emailService;
    }

    // Sem GET de envio de e-mail: mutação em GET é acionável por
    // navegação cross-site (SameSite=Lax) e esgota a cota diária
    // global. Confirmação de conta é POST /auth/resend-confirmation
    // (3/h por usuário, recusa conta já confirmada).

    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping
    public ResponseEntity<Page<EmailResponse>> getAll(Pageable pageable) {
        return ResponseEntity.ok(emailService.findAll(pageable));
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    // Id numérico: sem a restrição, POST /emails/send (legado removido)
    // casava este path e retornava 405 em vez de 404.
    @GetMapping("/{id:\\d+}")
    public ResponseEntity<EmailResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(emailService.findResponseById(id));
    }
}
