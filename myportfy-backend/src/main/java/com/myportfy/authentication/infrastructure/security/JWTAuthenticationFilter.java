package com.myportfy.authentication.infrastructure.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.api.request.CredentialsRequest;
import com.myportfy.authentication.application.CaptchaGate;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.shared.domain.CaptchaInvalidException;
import com.myportfy.shared.domain.CaptchaRequiredException;
import com.myportfy.shared.domain.ServiceBusyException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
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
 * UserService.loadUserByUsername). Em caso de sucesso, a sessão é só
 * por cookie httpOnly: o JWT sai no cookie {@code myportfy_token} e o
 * token cru nunca é emitido no header Authorization (#926).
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
    private final CaptchaGate captchaGate;

    /** Identificador digitado, para o sucesso zerar a contagem do mesmo par. */
    private static final String LOGIN_IDENTIFIER_ATTRIBUTE = "loginIdentifier";

    public JWTAuthenticationFilter(
            AuthenticationManager authenticationManager,
            JwtTokenService jwtTokenService,
            RefreshTokenService refreshTokens,
            UserService userService,
            TokenVersionRegistry tokenVersions,
            LoginAttemptGate loginGate,
            LoginMetrics loginMetrics,
            CaptchaGate captchaGate) {
        this.authenticationManager = authenticationManager;
        this.jwtTokenService = jwtTokenService;
        this.refreshTokens = refreshTokens;
        this.userService = userService;
        this.tokenVersions = tokenVersions;
        this.loginGate = loginGate;
        this.loginMetrics = loginMetrics;
        this.captchaGate = captchaGate;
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
        // Desafio anti-robô progressivo (#880): degrau seguinte ao
        // rate limit — só entra depois do limiar de falhas do par.
        assertCaptchaSatisfied(req, cred);
        req.setAttribute(LOGIN_IDENTIFIER_ATTRIBUTE, cred.getUsername());
        UsernamePasswordAuthenticationToken authToken =
                new UsernamePasswordAuthenticationToken(cred.getUsername(), cred.getPassword(), new ArrayList<>());
        try {
            return authenticationManager.authenticate(authToken);
        } catch (BadCredentialsException e) {
            // Credencial recusada soma na janela do desafio
            // progressivo; bloqueio de taxa/conta não é falha de
            // credencial e não soma.
            captchaGate.recordLoginFailure(cred.getUsername(), req);
            throw e;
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

    /**
     * Com o par no limiar de falhas, a tentativa só chega na
     * credencial com o token do desafio válido: sem token, 403
     * CAPTCHA_REQUIRED; token recusado, 403 CAPTCHA_INVALID —
     * traduzidos no {@link #unsuccessfulAuthentication}.
     */
    private void assertCaptchaSatisfied(HttpServletRequest req, CredentialsRequest cred) {
        switch (captchaGate.loginVerdict(cred.getUsername(), cred.getTurnstileToken(), req)) {
            case REQUIRED -> throw new CaptchaChallengeException(
                    CaptchaRequiredException.CODE, CaptchaRequiredException.MESSAGE);
            case INVALID -> throw new CaptchaChallengeException(
                    CaptchaInvalidException.CODE, CaptchaInvalidException.MESSAGE);
            case VALID -> {
                // Sem exigência ou token aceito: segue para a credencial.
            }
        }
    }

    @Override
    protected void successfulAuthentication(
            HttpServletRequest req, HttpServletResponse res, FilterChain chain, Authentication auth)
            throws IOException, ServletException {
        loginMetrics.success();
        // Sucesso zera a contagem de falhas do par na hora (#880).
        if (req.getAttribute(LOGIN_IDENTIFIER_ATTRIBUTE) instanceof String identifier) {
            captchaGate.clearLoginFailures(identifier, req);
        }
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        tokenVersions.recordCurrent(principal.getId(), principal.getTokenVersion());
        String token = jwtTokenService.generateToken(principal);
        Long id = principal.getId();

        jwtTokenService.addAuthCookie(res, token);
        // Sessao longa: refresh token rotativo em cookie de caminho
        // restrito; o access acima e curto e renova sem novo login.
        User user = userService.findById(id);
        jwtTokenService.addRefreshCookie(res, refreshTokens.issue(user, req.getHeader("User-Agent")));
        // Sem o token também no cabeçalho Authorization (#926):
        // o front é cookie-only e não lia o cabeçalho — token cru
        // fora do cookie httpOnly só amplia a superfície de vazamento.
        res.addHeader("user_public_id", user.getPublicId().toString());
        res.addHeader("access-control-expose-headers", "user_public_id");
    }

    @Override
    protected void unsuccessfulAuthentication(
            HttpServletRequest req, HttpServletResponse res, AuthenticationException failed) throws IOException {
        boolean throttled = failed instanceof LockedException;
        boolean busy = failed instanceof BulkheadFullException;
        boolean captcha = failed instanceof CaptchaChallengeException;
        if (throttled || busy) {
            loginMetrics.throttled();
        } else {
            loginMetrics.failure();
        }
        // Mesmo formato do ControllerExceptionHandler (code/message).
        // Mapa em vez do DTO ErrorResponse para não depender de módulos
        // Jackson fora do contexto Spring aqui.
        Map<String, Object> body = new LinkedHashMap<>();
        HttpStatus status = throttled
                ? HttpStatus.TOO_MANY_REQUESTS
                : busy ? HttpStatus.SERVICE_UNAVAILABLE : captcha ? HttpStatus.FORBIDDEN : HttpStatus.UNAUTHORIZED;
        body.put(
                "code",
                throttled
                        ? "TOO_MANY_REQUESTS"
                        : busy
                                ? "SERVICE_BUSY"
                                : captcha ? ((CaptchaChallengeException) failed).code() : INVALID_CREDENTIALS_CODE);
        body.put(
                "message",
                throttled
                        ? "Muitas tentativas de login. Aguarde alguns minutos."
                        : busy
                                ? "Muitas operações simultâneas. Tente novamente em instantes."
                                : captcha ? failed.getMessage() : INVALID_CREDENTIALS_MESSAGE);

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

    /** Sinal interno do desafio anti-robô do login (#880): carrega o código estável da resposta 403. */
    static class CaptchaChallengeException extends AuthenticationException {
        private final String code;

        CaptchaChallengeException(String code, String message) {
            super(message);
            this.code = code;
        }

        String code() {
            return code;
        }
    }
}
