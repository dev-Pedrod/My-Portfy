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
import com.myportfy.shared.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Locale;


@RestController
@RequestMapping("/emails")
public class EmailController {

    private final EmailService emailService;
    private final UserService userService;

    private final CurrentUserProvider currentUser;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;

    public EmailController(EmailService emailService, UserService userService,
                           CurrentUserProvider currentUser,
                           RateLimiter rateLimiter, ClientIpResolver clientIp) {
        this.currentUser = currentUser;
        this.emailService = emailService;
        this.userService = userService;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
    }

    // Sem GET de envio de e-mail: mutação em GET é acionável por
    // navegação cross-site (SameSite=Lax) e esgota a cota diária
    // global. Confirmação de conta é POST /auth/resend-confirmation
    // (3/h por usuário, recusa conta já confirmada).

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

    @PostMapping("/send-password-change")
    public ResponseEntity<String> updatePassword() {
        User user = userService.findById(currentUser.id());
        // E-mail confirmado antes de consumir cota ou criar token.
        if (!Boolean.TRUE.equals(user.getIsEmailEnabled())) {
            throw new AuthorizationException("Confirme seu e-mail para alterar sua senha!");
        }
        // Mesmo teto do reenvio de confirmação: loop não esgota a
        // cota diária global de e-mail.
        RateLimiter.Decision decision = rateLimiter.tryAcquire(
                "password-change:" + user.getId(), 3, Duration.ofHours(1));
        if (!decision.allowed()) {
            return ResponseEntity.status(429)
                    .header("Retry-After",
                            String.valueOf(decision.retryAfterSeconds()))
                    .build();
        }
        emailService.sendPasswordUpdateConfirmation(user);
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }

    /**
     * Publico, entao: teto por e-mail+IP e por IP, resposta uniforme
     * e envio so para conta desativada existente (sem relay para
     * qualquer endereco nem enumeracao).
     */
    @PostMapping("/send-reactivate-user")
    public ResponseEntity<String> ReactivateUser(@RequestParam String email,
                                                 HttpServletRequest request) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String ip = clientIp.resolve(request);
        boolean allowed = rateLimiter.tryAcquire(
                        "reactivate:ip:" + ip, 10, Duration.ofHours(1)).allowed()
                && rateLimiter.tryAcquire(
                        "reactivate:" + normalized + ":" + ip, 3, Duration.ofHours(1)).allowed();
        if (allowed && userService.isDisabledAccount(normalized)) {
            emailService.sendEmailReactivateUser(normalized);
        }
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }
}
