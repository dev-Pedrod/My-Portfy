package com.myportfy.authentication.infrastructure.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.api.request.CredentialsRequest;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.shared.domain.ServiceBusyException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Login em POST /login (padrão do UsernamePasswordAuthenticationFilter).
 * O identificador pode ser o nome de usuário ou o e-mail (ver
 * UserService.loadUserByUsername). Em caso de sucesso emite o JWT no
 * cookie httpOnly {@code myportfy_token} e também no header Authorization,
 * por compatibilidade com o front atual.
 *
 * <p>Credencial inválida (usuário inexistente, senha errada, corpo
 * malformado ou campos em branco) retorna sempre 401 com o corpo de erro
 * padronizado da API e a mesma mensagem genérica, sem vazar qual campo
 * está incorreto.</p>
 *
 * <p>O rate limit pré-hash mora no {@link LoginAttemptGate} e os
 * contadores por desfecho, no {@link LoginMetrics}.</p>
 */
public class JWTAuthenticationFilter extends UsernamePasswordAuthenticationFilter {

    static final String INVALID_CREDENTIALS_CODE = "INVALID_CREDENTIALS";
    static final String INVALID_CREDENTIALS_MESSAGE = "Usuário ou senha incorretos.";

    /**
     * Teto de senha compatível com o BCrypt (ele só usa os primeiros
     * 72 bytes): acima disso é credencial inválida, recusada antes de
     * qualquer hash. Senha válida do cadastro tem no máximo 32.
     */
    static final int MAX_PASSWORD_LENGTH = 72;

    private final JwtTokenService jwtTokenService;
    private final AuthenticationManager authenticationManager;
    private final RefreshTokenService refreshTokens;
    private final UserService userService;
    private final TokenVersionRegistry tokenVersions;
    private final LoginAttemptGate loginGate;
    private final LoginMetrics loginMetrics;

    public JWTAuthenticationFilter(
            AuthenticationManager authenticationManager,
            JwtTokenService jwtTokenService,
            RefreshTokenService refreshTokens,
            UserService userService,
            TokenVersionRegistry tokenVersions,
            LoginAttemptGate loginGate,
            LoginMetrics loginMetrics) {
        this.authenticationManager = authenticationManager;
        this.jwtTokenService = jwtTokenService;
        this.refreshTokens = refreshTokens;
        this.userService = userService;
        this.tokenVersions = tokenVersions;
        this.loginGate = loginGate;
        this.loginMetrics = loginMetrics;
    }

    @Override
    public Authentication attemptAuthentication(HttpServletRequest req, HttpServletResponse res)
            throws AuthenticationException {
        CredentialsRequest cred;
        try {
            cred = new ObjectMapper().readValue(req.getInputStream(), CredentialsRequest.class);
        } catch (IOException e) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE, e);
        }
        if (cred == null
                || cred.getUsername() == null
                || cred.getUsername().isBlank()
                || cred.getPassword() == null
                || cred.getPassword().isBlank()
                || cred.getPassword().length() > MAX_PASSWORD_LENGTH) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE);
        }
        // Rate limit antes do hash (por IP e por identificador+IP).
        loginGate.assertAllowed(req, cred.getUsername());
        UsernamePasswordAuthenticationToken authToken =
                new UsernamePasswordAuthenticationToken(cred.getUsername(), cred.getPassword(), new ArrayList<>());
        try {
            return authenticationManager.authenticate(authToken);
        } catch (RuntimeException e) {
            // Bulkhead de hashes cheio: 503 + Retry-After, sem enfileirar.
            for (Throwable cause = e; cause != null; cause = cause.getCause()) {
                if (cause instanceof ServiceBusyException busy) {
                    req.setAttribute(LoginAttemptGate.RETRY_AFTER_ATTRIBUTE, busy.getRetryAfterSeconds());
                    throw new BulkheadFullException();
                }
            }
            throw e;
        }
    }

    @Override
    protected void successfulAuthentication(
            HttpServletRequest req, HttpServletResponse res, FilterChain chain, Authentication auth)
            throws IOException, ServletException {
        loginMetrics.success();
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        tokenVersions.recordCurrent(principal.getId(), principal.getTokenVersion());
        String token = jwtTokenService.generateToken(principal);
        Long id = principal.getId();

        jwtTokenService.addAuthCookie(res, token);
        // Sessao longa: refresh token rotativo em cookie de caminho
        // restrito; o access acima e curto e renova sem novo login.
        User user = userService.findById(id);
        jwtTokenService.addRefreshCookie(res, refreshTokens.issue(user, req.getHeader("User-Agent")));
        res.addHeader("Authorization", token);
        res.addHeader("user_public_id", user.getPublicId().toString());
        res.addHeader("access-control-expose-headers", "Authorization, user_public_id");
    }

    @Override
    protected void unsuccessfulAuthentication(
            HttpServletRequest req, HttpServletResponse res, AuthenticationException failed) throws IOException {
        boolean throttled = failed instanceof LockedException;
        boolean busy = failed instanceof BulkheadFullException;
        if (throttled || busy) {
            loginMetrics.throttled();
        } else {
            loginMetrics.failure();
        }
        // Mesmo formato do ControllerExceptionHandler (timeStamp/status/
        // statusCode/code/message/path). Mapa em vez do DTO ErrorResponse para
        // não depender de módulos Jackson fora do contexto Spring aqui.
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timeStamp", LocalDateTime.now().toString());
        HttpStatus status = throttled
                ? HttpStatus.TOO_MANY_REQUESTS
                : busy ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.UNAUTHORIZED;
        body.put("status", status.name());
        body.put("statusCode", status.value());
        body.put("code", throttled ? "TOO_MANY_REQUESTS" : busy ? "SERVICE_BUSY" : INVALID_CREDENTIALS_CODE);
        body.put(
                "message",
                throttled
                        ? "Muitas tentativas de login. Aguarde alguns minutos."
                        : busy
                                ? "Muitas operações simultâneas. Tente novamente em instantes."
                                : INVALID_CREDENTIALS_MESSAGE);
        body.put("path", req.getRequestURI());

        res.setStatus(status.value());
        if ((throttled || busy)
                && req.getAttribute(LoginAttemptGate.RETRY_AFTER_ATTRIBUTE) instanceof Long retryAfter) {
            res.setHeader("Retry-After", String.valueOf(retryAfter));
        }
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        new ObjectMapper().writeValue(res.getWriter(), body);
    }

    /** Sinal interno do bulkhead cheio para o unsuccessfulAuthentication. */
    static class BulkheadFullException extends AuthenticationException {
        BulkheadFullException() {
            super("Bulkhead de hashes cheio.");
        }
    }
}
