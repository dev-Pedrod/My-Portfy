package com.myportfy.authentication.application;

import com.myportfy.account.application.UserService;
import com.myportfy.email.application.EmailService;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * Caso de uso do "esqueci minha senha": dispara o e-mail de reset
 * quando os tetos deixam (por e-mail+IP e por IP), sem revelar se a
 * conta existe — conta inexistente, teto estourado e e-mail vazio
 * têm exatamente o mesmo desfecho para quem chama.
 */
@Service
public class RequestPasswordReset {

    private final UserService userService;
    private final EmailService emailService;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;

    public RequestPasswordReset(
            UserService userService, EmailService emailService, RateLimiter rateLimiter, ClientIpResolver clientIp) {
        this.userService = userService;
        this.emailService = emailService;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
    }

    public void requestReset(String email, HttpServletRequest request) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String ip = clientIp.resolve(request);
        boolean allowed = rateLimiter
                        .tryAcquire("forgot:ip:" + ip, 10, Duration.ofHours(1))
                        .allowed()
                && rateLimiter
                        .tryAcquire("forgot:" + normalized + ":" + ip, 3, Duration.ofHours(1))
                        .allowed();
        if (allowed && !normalized.isBlank()) {
            try {
                emailService.sendResetPassword(userService.findByEmailIgnoreCase(normalized));
            } catch (RuntimeException e) {
                // Conta inexistente: mesma resposta, nenhum e-mail.
            }
        }
    }
}
