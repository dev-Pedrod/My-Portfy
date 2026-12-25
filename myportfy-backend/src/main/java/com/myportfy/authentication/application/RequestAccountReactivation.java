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
 * Caso de uso do "quero minha conta de volta" (#763): dispara o
 * e-mail de reativacao quando os tetos deixam e ha conta desativada
 * dentro da janela de 30 dias naquele e-mail — sem revelar nada a
 * quem chama: conta ativa, inexistente, fora da janela e teto
 * estourado tem exatamente o mesmo desfecho (o espelho do
 * RequestPasswordReset).
 */
@Service
public class RequestAccountReactivation {

    private final UserService userService;
    private final EmailService emailService;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;

    public RequestAccountReactivation(
            UserService userService, EmailService emailService, RateLimiter rateLimiter, ClientIpResolver clientIp) {
        this.userService = userService;
        this.emailService = emailService;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
    }

    public void requestReactivation(String email, HttpServletRequest request) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String ip = clientIp.resolve(request);
        boolean allowed = rateLimiter
                        .tryAcquire("reactivate:ip:" + ip, 10, Duration.ofHours(1))
                        .allowed()
                && rateLimiter
                        .tryAcquire("reactivate:" + normalized + ":" + ip, 3, Duration.ofHours(1))
                        .allowed();
        if (allowed && !normalized.isBlank()) {
            try {
                userService
                        .disabledUsernameWithinWindow(normalized)
                        .ifPresent(username -> emailService.sendReactivation(normalized, username));
            } catch (RuntimeException e) {
                // Falha de envio nao muda a resposta: o desfecho para
                // quem chama e sempre o mesmo (anti-enumeracao).
            }
        }
    }
}
