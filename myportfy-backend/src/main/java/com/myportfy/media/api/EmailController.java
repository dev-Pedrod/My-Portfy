package com.myportfy.media.api;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.media.domain.Email;
import com.myportfy.identity.domain.User;
import com.myportfy.media.api.EmailDto;
import com.myportfy.media.application.EmailService;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.domain.AuthorizationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/emails")
public class EmailController {

    private final EmailService emailService;
    private final UserService userService;

    private final CurrentUserProvider currentUser;

    public EmailController(EmailService emailService, UserService userService, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.emailService = emailService;
        this.userService = userService;
    }

    @GetMapping("send-account-confirmation")
    public ResponseEntity<String> sendAccountConfirmation() {
        emailService.sendAccountConfirmation(userService.findById(currentUser.id()));
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping
    public ResponseEntity<Page<EmailDto>> getAll(Pageable pageable) {
        return ResponseEntity.ok(emailService.findAll(pageable));
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    // Id numérico: sem a restrição, POST /emails/send (legado removido)
    // casava este path e retornava 405 em vez de 404.
    @GetMapping("/{id:\\d+}")
    public ResponseEntity<EmailDto> getById(@PathVariable Long id) {
        return ResponseEntity.ok(emailService.findDtoById(id));
    }

    @GetMapping("/send-password-change")
    public ResponseEntity<String> updatePassword() {
        User user = userService.findById(currentUser.id());
        if (!user.getIsEmailEnabled()) {
            throw new AuthorizationException("Confirme seu e-mail para alterar sua senha!");
        }
        emailService.sendPasswordUpdateConfirmation(user);
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }

    @GetMapping("/send-reactivate-user")
    public ResponseEntity<String> ReactivateUser(@RequestParam String email) {
        emailService.sendEmailReactivateUser(email);
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }
}
