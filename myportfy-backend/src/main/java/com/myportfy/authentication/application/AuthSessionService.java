package com.myportfy.authentication.application;

import com.myportfy.authentication.infrastructure.oauth.PendingAuthorizationStore;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Service;

/**
 * Sessão HTTP do ponto de vista do caso de uso: emitir access token e
 * escrever/limpar os cookies de sessão. A criptografia do JWT e o
 * formato do cookie ficam na infraestrutura de segurança
 * ({@link JwtTokenService}); o controller só chama este serviço.
 */
@Service
public class AuthSessionService {

    private final JwtTokenService jwtTokenService;
    private final PendingAuthorizationStore pendingAuthorizations;

    public AuthSessionService(JwtTokenService jwtTokenService, PendingAuthorizationStore pendingAuthorizations) {
        this.jwtTokenService = jwtTokenService;
        this.pendingAuthorizations = pendingAuthorizations;
    }

    public String refreshCookieName() {
        return JwtTokenService.REFRESH_COOKIE_NAME;
    }

    public String issueAccessToken(UserPrincipal principal) {
        return jwtTokenService.generateToken(principal);
    }

    public void addAuthCookie(HttpServletResponse response, String token) {
        jwtTokenService.addAuthCookie(response, token);
    }

    public void addRefreshCookie(HttpServletResponse response, String refreshToken) {
        jwtTokenService.addRefreshCookie(response, refreshToken);
    }

    public void clearSessionCookies(HttpServletResponse response) {
        jwtTokenService.clearAuthCookie(response);
        jwtTokenService.clearRefreshCookie(response);
    }

    /**
     * Expira o cookie do fluxo OAuth pendente: logout encerra também
     * uma tentativa de vínculo/login social em andamento, para ela
     * não sobreviver à sessão que a iniciou.
     */
    public void clearPendingAuthorization(HttpServletResponse response) {
        pendingAuthorizations.clear(response);
    }
}
