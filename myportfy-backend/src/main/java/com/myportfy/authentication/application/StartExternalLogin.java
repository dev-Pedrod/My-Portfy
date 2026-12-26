package com.myportfy.authentication.application;

import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.OAuthProperties;
import com.myportfy.authentication.infrastructure.oauth.ExternalProviderRegistry;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorization;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorizationStore;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import org.springframework.stereotype.Service;

/**
 * Início do login social: gera state, verificador PKCE e nonce da
 * tentativa, guarda tudo no cookie assinado e devolve a URL de
 * autorização do provedor. Vincular exige sessão (a intenção e o
 * dono vão dentro do cookie assinado); entrar, não.
 */
@Service
public class StartExternalLogin {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final ExternalProviderRegistry providers;
    private final PendingAuthorizationStore pendingStore;
    private final OAuthProperties oauth;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final CurrentUserProvider currentUser;

    public StartExternalLogin(
            ExternalProviderRegistry providers,
            PendingAuthorizationStore pendingStore,
            OAuthProperties oauth,
            RateLimiter rateLimiter,
            ClientIpResolver clientIp,
            CurrentUserProvider currentUser) {
        this.providers = providers;
        this.pendingStore = pendingStore;
        this.oauth = oauth;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.currentUser = currentUser;
    }

    public String start(
            ExternalProvider provider, boolean link, HttpServletRequest request, HttpServletResponse response) {
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("oauth:start:ip:" + clientIp.resolve(request), 20, Duration.ofMinutes(10));
        if (!decision.allowed()) {
            throw new ExternalLoginException("rate_limited", "Muitas tentativas. Aguarde um pouco e tente de novo.");
        }
        ExternalIdentityProvider adapter = providers
                .find(provider)
                .orElseThrow(() -> new ExternalLoginException("unavailable", "Este provedor não está disponível."));
        Long userId = null;
        if (link) {
            userId = currentUser.id();
            if (userId == null) {
                throw new ExternalLoginException("login_required", "Entre na sua conta para vincular um provedor.");
            }
        }
        String state = randomToken();
        String codeVerifier = randomToken();
        String nonce = randomToken();
        long expiresAt = System.currentTimeMillis() / 1000 + PendingAuthorizationStore.TTL.toSeconds();
        pendingStore.save(
                response, new PendingAuthorization(provider, state, codeVerifier, nonce, link, userId, expiresAt));
        String redirectUri = oauth.redirectUri(provider.name().toLowerCase());
        return adapter.authorizationUrl(state, codeChallenge(codeVerifier), nonce, redirectUri);
    }

    private static String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Desafio PKCE S256: base64url(SHA-256(verificador)). */
    public static String codeChallenge(String codeVerifier) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(codeVerifier.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
