package com.myportfy.authentication.application;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.email.application.EmailService;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import java.time.Duration;
import org.springframework.stereotype.Service;

/**
 * Caso de uso do reenvio do e-mail de confirmação para o usuário
 * logado: e-mail já confirmado e teto por usuário (reenvio em loop
 * não pode esgotar a cota do provedor) viram desfechos tipados; o
 * controller só traduz o desfecho para HTTP.
 */
@Service
public class ResendConfirmation {

    public enum Outcome {
        SENT,
        ALREADY_CONFIRMED,
        THROTTLED
    }

    public record Result(Outcome outcome, long retryAfterSeconds) {}

    private final UserService userService;
    private final EmailService emailService;
    private final RateLimiter rateLimiter;
    private final CurrentUserProvider currentUser;

    public ResendConfirmation(
            UserService userService,
            EmailService emailService,
            RateLimiter rateLimiter,
            CurrentUserProvider currentUser) {
        this.userService = userService;
        this.emailService = emailService;
        this.rateLimiter = rateLimiter;
        this.currentUser = currentUser;
    }

    public Result resend() {
        User user = userService.findById(currentUser.id());
        if (Boolean.TRUE.equals(user.getIsEmailEnabled())) {
            return new Result(Outcome.ALREADY_CONFIRMED, 0);
        }
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("resend-confirmation:" + user.getId(), 3, Duration.ofHours(1));
        if (!decision.allowed()) {
            return new Result(Outcome.THROTTLED, decision.retryAfterSeconds());
        }
        emailService.sendAccountConfirmation(user);
        return new Result(Outcome.SENT, 0);
    }
}
