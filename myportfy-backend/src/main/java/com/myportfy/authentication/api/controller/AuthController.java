package com.myportfy.authentication.api.controller;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.AuthSessionService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.RefreshRequestGuard;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.email.application.EmailService;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import com.myportfy.shared.api.response.ErrorResponse;
import com.myportfy.shared.domain.SessionExpiredException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("auth/")
public class AuthController {

    private final AuthSessionService authSession;
    private final UserService userService;
    private final EmailService emailService;
    private final RefreshTokenService refreshTokens;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RefreshRequestGuard requestGuard;

    private final CurrentUserProvider currentUser;

    public AuthController(
            AuthSessionService authSession,
            UserService userService,
            EmailService emailService,
            CurrentUserProvider currentUser,
            RefreshTokenService refreshTokens,
            RateLimiter rateLimiter,
            ClientIpResolver clientIp,
            RefreshRequestGuard requestGuard) {
        this.currentUser = currentUser;
        this.authSession = authSession;
        this.userService = userService;
        this.emailService = emailService;
        this.refreshTokens = refreshTokens;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.requestGuard = requestGuard;
    }

    /**
     * Renova a sessao a partir do refresh token (cookie httpOnly de
     * caminho restrito): rotaciona o refresh, emite access token curto
     * novo. Publico porque o access pode ja ter expirado; a protecao e
     * o proprio refresh token + SameSite=Lax + header customizado
     * obrigatorio (CSRF: formulario cross-site nao define header) +
     * rate limit por IP. Refresh invalido/expirado/reusado: 401
     * SESSION_EXPIRED e cookies limpos.
     */
    @PostMapping("/refresh-token")
    public ResponseEntity<Void> refreshToken(HttpServletRequest request, HttpServletResponse response) {
        requestGuard.assertAllowed(request.getHeader("X-Requested-With"), request.getHeader("Origin"));
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("refresh:ip:" + clientIp.resolve(request), 30, Duration.ofMinutes(1));
        if (!decision.allowed()) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(decision.retryAfterSeconds()))
                    .build();
        }
        try {
            RefreshTokenService.RotatedSession session = refreshTokens.rotate(
                    cookieValue(request, authSession.refreshCookieName()), request.getHeader("User-Agent"));
            String token = authSession.issueAccessToken(session.principal());
            authSession.addAuthCookie(response, token);
            authSession.addRefreshCookie(response, session.refreshToken());
            response.addHeader("Authorization", "Bearer " + token);
            response.addHeader("access-control-expose-headers", "Authorization");
            return ResponseEntity.noContent().build();
        } catch (SessionExpiredException e) {
            authSession.clearSessionCookies(response);
            throw e;
        }
    }

    private static String cookieValue(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        return Arrays.stream(cookies)
                .filter(cookie -> name.equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse(null);
    }

    /**
     * Logout idempotente: sempre 204 limpando os cookies, mesmo sem
     * cookie ou com sessao expirada (endpoint publico). Revoga a familia
     * do refresh token apresentado: a sessao nao renova mais. O access
     * token ja emitido continua valido ate expirar (curto, 15 min).
     */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        refreshTokens.revoke(cookieValue(request, authSession.refreshCookieName()));
        authSession.clearSessionCookies(response);
        return ResponseEntity.noContent().build();
    }

    /**
     * Reenvia o e-mail de confirmação de conta para o usuário logado
     * (novo token, reusando o mesmo serviço do cadastro). 204 quando o
     * reenvio é disparado; 409 com code EMAIL_ALREADY_CONFIRMED se o
     * e-mail já estiver confirmado. Exige autenticação (403 sem sessão).
     */
    @PostMapping("/resend-confirmation")
    public ResponseEntity<?> resendConfirmation(HttpServletRequest request) {
        User user = userService.findById(currentUser.id());
        if (Boolean.TRUE.equals(user.getIsEmailEnabled())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ErrorResponse.builder()
                            .timeStamp(LocalDateTime.now())
                            .status(HttpStatus.CONFLICT)
                            .statusCode(HttpStatus.CONFLICT.value())
                            .code("EMAIL_ALREADY_CONFIRMED")
                            .message("Seu e-mail já foi confirmado.")
                            .path(request.getRequestURI())
                            .build());
        }
        // Teto por usuario: reenvio em loop nao pode esgotar a cota
        // de e-mail do provedor.
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("resend-confirmation:" + user.getId(), 3, Duration.ofHours(1));
        if (!decision.allowed()) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(decision.retryAfterSeconds()))
                    .build();
        }
        emailService.sendAccountConfirmation(user);
        return ResponseEntity.noContent().build();
    }

    /**
     * Resposta uniforme (200) exista ou nao a conta e tenha ou nao
     * disparado e-mail: sem enumeracao de usuarios e sem email
     * bombing. Teto por e-mail+IP e por IP; acima dele, nada e
     * enviado, mas a resposta e identica.
     */
    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@RequestParam String email, HttpServletRequest request) {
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
        return ResponseEntity.ok().build();
    }
}
