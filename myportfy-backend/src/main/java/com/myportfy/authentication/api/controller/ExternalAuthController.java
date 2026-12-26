package com.myportfy.authentication.api.controller;

import com.myportfy.authentication.api.response.ExternalProviderResponse;
import com.myportfy.authentication.application.AuthSessionService;
import com.myportfy.authentication.application.CompleteExternalLogin;
import com.myportfy.authentication.application.ExternalLoginException;
import com.myportfy.authentication.application.ExternalProviderCatalog;
import com.myportfy.authentication.application.ExternalRedirects;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.StartExternalLogin;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.authentication.domain.ExternalProvider;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Início e callback do login social. Os dois endpoints são
 * navegação do navegador (redirect de ida e volta do provedor), não
 * API JSON: todo desfecho vira um redirect para um destino interno
 * fixo do front, com o motivo na query quando há o que avisar. A
 * sessão emitida é a mesma do login por senha (access em cookie +
 * refresh rotativo).
 */
@RestController
@RequestMapping("auth/oauth")
public class ExternalAuthController {

    private final StartExternalLogin startLogin;
    private final CompleteExternalLogin completeLogin;
    private final ExternalProviderCatalog catalog;
    private final ExternalRedirects redirects;
    private final AuthSessionService authSession;
    private final RefreshTokenService refreshTokens;
    private final TokenVersionRegistry tokenVersions;

    public ExternalAuthController(
            StartExternalLogin startLogin,
            CompleteExternalLogin completeLogin,
            ExternalProviderCatalog catalog,
            ExternalRedirects redirects,
            AuthSessionService authSession,
            RefreshTokenService refreshTokens,
            TokenVersionRegistry tokenVersions) {
        this.startLogin = startLogin;
        this.completeLogin = completeLogin;
        this.catalog = catalog;
        this.redirects = redirects;
        this.authSession = authSession;
        this.refreshTokens = refreshTokens;
        this.tokenVersions = tokenVersions;
    }

    /** Provedores habilitados (com adaptador e configuração) para as telas. */
    @GetMapping("/providers")
    public List<ExternalProviderResponse> enabledProviders() {
        return catalog.enabled().stream().map(ExternalProviderResponse::from).toList();
    }

    @GetMapping("/{provider}/authorize")
    public void authorize(
            @PathVariable String provider,
            @RequestParam(required = false) String intent,
            HttpServletRequest request,
            HttpServletResponse response)
            throws IOException {
        ExternalProvider parsed = parseProvider(provider);
        if (parsed == null) {
            response.sendRedirect(redirects.loginWithReason("unavailable"));
            return;
        }
        try {
            String url = startLogin.start(parsed, "link".equals(intent), request, response);
            response.sendRedirect(url);
        } catch (ExternalLoginException e) {
            response.sendRedirect(redirects.loginWithReason(e.reason()));
        }
    }

    @GetMapping("/{provider}/callback")
    public void callback(
            @PathVariable String provider,
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error,
            HttpServletRequest request,
            HttpServletResponse response)
            throws IOException {
        ExternalProvider parsed = parseProvider(provider);
        String target;
        try {
            if (parsed == null || error != null) {
                target = redirects.loginWithReason("error");
            } else {
                CompleteExternalLogin.Result result = completeLogin.complete(parsed, code, state, request);
                target = switch (result.outcome()) {
                    case LOGGED_IN -> {
                        tokenVersions.recordCurrent(
                                result.principal().getId(), result.principal().getTokenVersion());
                        String token = authSession.issueAccessToken(result.principal());
                        authSession.addAuthCookie(response, token);
                        authSession.addRefreshCookie(
                                response, refreshTokens.issue(result.user(), request.getHeader("User-Agent")));
                        yield redirects.home();
                    }
                    case LINKED -> redirects.linkedSettings(result.user().getUsername());
                    case CONFLICT -> redirects.loginWithReason("conflict");
                    case LINK_CONFLICT -> redirects.settingsConflict();
                    case FAILED -> redirects.loginWithReason("error");};
            }
        } finally {
            // O cookie pendente morre em TODO desfecho do callback —
            // inclusive exceção fora dos try internos (#535) — e sempre
            // ANTES do redirect: depois do sendRedirect a resposta está
            // comitada e o container ignora qualquer header novo (#504).
            completeLogin.discardPending(response);
        }
        response.sendRedirect(target);
    }

    private static ExternalProvider parseProvider(String raw) {
        if (raw == null) {
            return null;
        }
        try {
            return ExternalProvider.valueOf(raw.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
