package com.myportfy.authentication.infrastructure.security;

import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Locale;
import org.springframework.security.authentication.LockedException;

/**
 * Rate limit do login, antes de qualquer hash de senha: por IP
 * (rajada distribuída entre contas) e por identificador+IP (força
 * bruta numa conta). O IP vem da cadeia de proxies validada, não do
 * header cru. Ao bloquear, guarda o {@code Retry-After} como atributo
 * da requisição e lança {@link LockedException}; quem responde o
 * erro é o filtro de login. Instanciado pela {@code SecurityConfig}
 * junto do filtro de login.
 */
class LoginAttemptGate {

    static final String RETRY_AFTER_ATTRIBUTE = "loginRetryAfterSeconds";

    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitProperties properties;

    LoginAttemptGate(RateLimiter rateLimiter, ClientIpResolver clientIp, RateLimitProperties properties) {
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.properties = properties;
    }

    void assertAllowed(HttpServletRequest req, String username) {
        String ip = clientIp.resolve(req);
        String identifier = username.trim().toLowerCase(Locale.ROOT);
        if (identifier.length() > 254) {
            identifier = identifier.substring(0, 254);
        }
        RateLimiter.Decision byIp =
                rateLimiter.tryAcquire("login:ip:" + ip, properties.loginPerIpPerMinute(), Duration.ofMinutes(1));
        RateLimiter.Decision byAccount = byIp.allowed()
                ? rateLimiter.tryAcquire(
                        "login:" + identifier + ":" + ip, properties.loginPerEmailIpPerMinute(), Duration.ofMinutes(1))
                : byIp;
        if (!byAccount.allowed()) {
            req.setAttribute(RETRY_AFTER_ATTRIBUTE, byAccount.retryAfterSeconds());
            throw new LockedException("Muitas tentativas de login.");
        }
    }
}
