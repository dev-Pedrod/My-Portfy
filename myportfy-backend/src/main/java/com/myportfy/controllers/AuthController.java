package com.myportfy.controllers;

import com.myportfy.config.jwt.JwtUtil;
import com.myportfy.services.IEmailService;
import com.myportfy.services.IUserService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("auth/")
public class AuthController {

    @Autowired
    private JwtUtil jwtUtil;
    @Autowired
    private IUserService userService;
    @Autowired
    private IEmailService emailService;

    @PostMapping("/refresh-token")
    public ResponseEntity<Void> refreshToken(HttpServletResponse response) {
        String token = jwtUtil.generateToken(userService.currentUserLoggedIn().getUsername());
        jwtUtil.addAuthCookie(response, token);
        response.addHeader("Authorization", "Bearer " + token);
        response.addHeader("access-control-expose-headers", "Authorization");
        return ResponseEntity.noContent().build();
    }

    /**
     * Logout: limpa o cookie httpOnly de autenticação. Endpoint autenticado
     * (cai no anyRequest().authenticated() do SecurityConfig) — só faz
     * sentido para quem está logado. O JWT em si é stateless e continua
     * válido até expirar se alguém tiver copiado o token do header.
     */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        jwtUtil.clearAuthCookie(response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@RequestParam String email) {
        emailService.sendResetPassword(userService.findByEmailIgnoreCase(email));
        return ResponseEntity.ok().build();
    }
}
