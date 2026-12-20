package com.myportfy.identity.infrastructure.security;
import com.myportfy.identity.application.JwtUtil;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import com.myportfy.shared.domain.ServiceBusyException;
import com.myportfy.shared.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.application.ratelimit.RateLimitProperties;
import com.myportfy.shared.application.ratelimit.RateLimiter;
import com.myportfy.identity.application.RefreshTokenService;
import com.myportfy.identity.application.TokenVersionRegistry;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.api.ControllerExceptionHandler;
import com.myportfy.shared.api.Response;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.identity.api.CredentialsDto;
import com.myportfy.identity.api.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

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
 */
public class JWTAuthenticationFilter extends UsernamePasswordAuthenticationFilter {

    static final String INVALID_CREDENTIALS_CODE = "INVALID_CREDENTIALS";
    static final String INVALID_CREDENTIALS_MESSAGE = "Usuário ou senha incorretos.";

    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;
    /**
     * Teto de senha compatível com o BCrypt (ele só usa os primeiros
     * 72 bytes): acima disso é credencial inválida, recusada antes de
     * qualquer hash. Senha válida do cadastro tem no máximo 32.
     */
    static final int MAX_PASSWORD_LENGTH = 72;
    private static final String RETRY_AFTER_ATTRIBUTE = "loginRetryAfterSeconds";

    private final RefreshTokenService refreshTokens;
    private final UserService userService;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitProperties rateLimitProperties;
    private final TokenVersionRegistry tokenVersions;

    private final Counter loginSuccess;
    private final Counter loginFailure;
    private final Counter loginThrottled;

    public JWTAuthenticationFilter(AuthenticationManager authenticationManager, JwtUtil jwtUtil,
                                   RefreshTokenService refreshTokens, UserService userService,
                                   RateLimiter rateLimiter,
                                   ClientIpResolver clientIp,
                                   RateLimitProperties rateLimitProperties,
                                   TokenVersionRegistry tokenVersions,
                                   MeterRegistry meters) {
        // Só o desfecho vira label: nunca usuário, IP ou identificador.
        this.loginSuccess = loginCounter(meters, "success");
        this.loginFailure = loginCounter(meters, "failure");
        this.loginThrottled = loginCounter(meters, "throttled");
        this.authenticationManager = authenticationManager;
        this.jwtUtil = jwtUtil;
        this.refreshTokens = refreshTokens;
        this.userService = userService;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.rateLimitProperties = rateLimitProperties;
        this.tokenVersions = tokenVersions;
    }

    private static Counter loginCounter(
            MeterRegistry meters, String outcome) {
        return Counter.builder("myportfy.auth.logins")
                .description("Tentativas de login por desfecho")
                .tag("outcome", outcome)
                .register(meters);
    }

    @Override
    public Authentication attemptAuthentication(HttpServletRequest req, HttpServletResponse res)
            throws AuthenticationException {
        CredentialsDto cred;
        try {
            cred = new ObjectMapper().readValue(req.getInputStream(), CredentialsDto.class);
        } catch (IOException e) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE, e);
        }
        if (cred == null
                || cred.getUsername() == null || cred.getUsername().isBlank()
                || cred.getPassword() == null || cred.getPassword().isBlank()
                || cred.getPassword().length() > MAX_PASSWORD_LENGTH) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE);
        }
        // Rate limit antes do hash: por IP (rajada distribuída entre
        // contas) e por identificador+IP (força bruta numa conta). O IP
        // vem da cadeia de proxies validada, não do header cru.
        String ip = clientIp.resolve(req);
        String identifier = cred.getUsername().trim()
                .toLowerCase(java.util.Locale.ROOT);
        if (identifier.length() > 254) {
            identifier = identifier.substring(0, 254);
        }
        RateLimiter.Decision byIp = rateLimiter.tryAcquire("login:ip:" + ip,
                rateLimitProperties.loginPerIpPerMinute(),
                java.time.Duration.ofMinutes(1));
        RateLimiter.Decision byAccount = byIp.allowed()
                ? rateLimiter.tryAcquire("login:" + identifier + ":" + ip,
                        rateLimitProperties.loginPerEmailIpPerMinute(),
                        java.time.Duration.ofMinutes(1))
                : byIp;
        if (!byAccount.allowed()) {
            req.setAttribute(RETRY_AFTER_ATTRIBUTE, byAccount.retryAfterSeconds());
            throw new LockedException("Muitas tentativas de login.");
        }
        UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(cred.getUsername(),
                cred.getPassword(), new ArrayList<>());
        try {
            return authenticationManager.authenticate(authToken);
        } catch (RuntimeException e) {
            // Bulkhead de hashes cheio: 503 + Retry-After, sem enfileirar.
            for (Throwable cause = e; cause != null; cause = cause.getCause()) {
                if (cause instanceof ServiceBusyException busy) {
                    req.setAttribute(RETRY_AFTER_ATTRIBUTE, busy.getRetryAfterSeconds());
                    throw new BulkheadFullException();
                }
            }
            throw e;
        }
    }

    @Override
    protected void successfulAuthentication(HttpServletRequest req, HttpServletResponse res, FilterChain chain,
                                            Authentication auth) throws IOException, ServletException {
        loginSuccess.increment();
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        tokenVersions.recordCurrent(principal.getId(), principal.getTokenVersion());
        String token = jwtUtil.generateToken(principal);
        Long id = principal.getId();

        jwtUtil.addAuthCookie(res, token);
        // Sessao longa: refresh token rotativo em cookie de caminho
        // restrito; o access acima e curto e renova sem novo login.
        User user = userService.findById(id);
        jwtUtil.addRefreshCookie(res,
                refreshTokens.issue(user, req.getHeader("User-Agent")));
        res.addHeader("Authorization", token);
        res.addHeader("user_id", id.toString());
        res.addHeader("access-control-expose-headers", "Authorization, user_id");
    }

    @Override
    protected void unsuccessfulAuthentication(HttpServletRequest req, HttpServletResponse res,
                                              AuthenticationException failed) throws IOException {
        boolean throttled = failed instanceof LockedException;
        boolean busy = failed instanceof BulkheadFullException;
        (throttled || busy ? loginThrottled : loginFailure).increment();
        // Mesmo formato do ControllerExceptionHandler (timeStamp/status/
        // statusCode/code/message/path). Mapa em vez do DTO Response para
        // não depender de módulos Jackson fora do contexto Spring aqui.
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timeStamp", LocalDateTime.now().toString());
        HttpStatus status = throttled ? HttpStatus.TOO_MANY_REQUESTS
                : busy ? HttpStatus.SERVICE_UNAVAILABLE
                : HttpStatus.UNAUTHORIZED;
        body.put("status", status.name());
        body.put("statusCode", status.value());
        body.put("code", throttled ? "TOO_MANY_REQUESTS"
                : busy ? "SERVICE_BUSY" : INVALID_CREDENTIALS_CODE);
        body.put("message", throttled
                ? "Muitas tentativas de login. Aguarde alguns minutos."
                : busy ? "Muitas operações simultâneas. Tente novamente em instantes."
                : INVALID_CREDENTIALS_MESSAGE);
        body.put("path", req.getRequestURI());

        res.setStatus(status.value());
        if ((throttled || busy)
                && req.getAttribute(RETRY_AFTER_ATTRIBUTE) instanceof Long retryAfter) {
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
