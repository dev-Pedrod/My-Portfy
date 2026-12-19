package com.myportfy.identity.api;
import com.myportfy.shared.infrastructure.security.SecurityConfig;

import com.myportfy.shared.infrastructure.security.CurrentUserProvider;

import com.myportfy.shared.infrastructure.security.JwtUtil;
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

    private final CurrentUserProvider currentUser;

    public AuthController(JwtUtil jwtUtil, UserService userService, EmailService emailService, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.jwtUtil = jwtUtil;
        this.userService = userService;
        this.emailService = emailService;
    }

    @PostMapping("/refresh-token")
    public ResponseEntity<Void> refreshToken(HttpServletResponse response) {
        String token = jwtUtil.generateToken(currentUser.username());
        jwtUtil.addAuthCookie(response, token);
        response.addHeader("Authorization", "Bearer " + token);
        response.addHeader("access-control-expose-headers", "Authorization");
        return ResponseEntity.noContent().build();
    }

    /**
     * Logout idempotente: sempre 204 limpando o cookie httpOnly de
     * autenticação, mesmo sem cookie, com sessão expirada ou token
     * inválido (endpoint público no SecurityConfig). O JWT em si é
     * stateless e continua válido até expirar se alguém tiver copiado o
     * token do header.
     */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        jwtUtil.clearAuthCookie(response);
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
