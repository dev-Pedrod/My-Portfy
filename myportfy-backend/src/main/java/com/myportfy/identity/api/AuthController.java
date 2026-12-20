package com.myportfy.identity.api;
import com.myportfy.identity.infrastructure.security.SecurityConfig;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.identity.application.JwtUtil;
import com.myportfy.identity.application.RefreshRateLimiter;
import com.myportfy.identity.application.RefreshTokenService;
import com.myportfy.shared.domain.SessionExpiredException;
import com.myportfy.shared.infrastructure.config.AppProperties;
import jakarta.servlet.http.Cookie;
import java.util.Arrays;
import com.myportfy.shared.api.Response;
import com.myportfy.identity.domain.User;
import com.myportfy.media.application.EmailService;
import com.myportfy.identity.application.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("auth/")
public class AuthController {

    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final EmailService emailService;
    private final RefreshTokenService refreshTokens;
    private final RefreshRateLimiter rateLimiter;
    private final String allowedOrigin;

    private final CurrentUserProvider currentUser;

    public AuthController(JwtUtil jwtUtil, UserService userService, EmailService emailService,
                          CurrentUserProvider currentUser, RefreshTokenService refreshTokens,
                          RefreshRateLimiter rateLimiter, AppProperties appProperties) {
        this.currentUser = currentUser;
        this.jwtUtil = jwtUtil;
        this.userService = userService;
        this.emailService = emailService;
        this.refreshTokens = refreshTokens;
        this.rateLimiter = rateLimiter;
        this.allowedOrigin = appProperties.frontBaseUrl();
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
        String origin = request.getHeader("Origin");
        if (request.getHeader("X-Requested-With") == null
                || (origin != null && !origin.equals(allowedOrigin))) {
            throw new SessionExpiredException();
        }
        if (!rateLimiter.tryAcquire(clientKey(request))) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).build();
        }
        try {
            RefreshTokenService.RotatedSession session = refreshTokens.rotate(
                    cookieValue(request, JwtUtil.REFRESH_COOKIE_NAME),
                    request.getHeader("User-Agent"));
            String token = jwtUtil.generateToken(session.user().getUsername());
            jwtUtil.addAuthCookie(response, token);
            jwtUtil.addRefreshCookie(response, session.refreshToken());
            response.addHeader("Authorization", "Bearer " + token);
            response.addHeader("access-control-expose-headers", "Authorization");
            return ResponseEntity.noContent().build();
        } catch (SessionExpiredException e) {
            jwtUtil.clearAuthCookie(response);
            jwtUtil.clearRefreshCookie(response);
            throw e;
        }
    }

    /** Atras do proxy, o IP real vem no X-Forwarded-For. */
    private static String clientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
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
        refreshTokens.revoke(cookieValue(request, JwtUtil.REFRESH_COOKIE_NAME));
        jwtUtil.clearAuthCookie(response);
        jwtUtil.clearRefreshCookie(response);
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
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Response.builder()
                    .timeStamp(LocalDateTime.now())
                    .status(HttpStatus.CONFLICT)
                    .statusCode(HttpStatus.CONFLICT.value())
                    .code("EMAIL_ALREADY_CONFIRMED")
                    .message("Seu e-mail já foi confirmado.")
                    .path(request.getRequestURI())
                    .build());
        }
        emailService.sendAccountConfirmation(user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@RequestParam String email) {
        emailService.sendResetPassword(userService.findByEmailIgnoreCase(email));
        return ResponseEntity.ok().build();
    }
}
