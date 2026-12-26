package com.myportfy.authentication.application;

import com.myportfy.authentication.infrastructure.OAuthProperties;
import org.springframework.stereotype.Component;

/**
 * Destinos internos do front para cada desfecho do login social. O
 * controller só escolhe o desfecho; quem monta a URL (base do front
 * por env, caminho fixo, motivo estável) é aqui — sem parâmetro de
 * destino livre, sem open redirect.
 */
@Component
public class ExternalRedirects {

    private final OAuthProperties oauth;

    public ExternalRedirects(OAuthProperties oauth) {
        this.oauth = oauth;
    }

    /** Pós-login do produto é o feed, como no login por senha. */
    public String home() {
        return oauth.frontendUrl("/feed");
    }

    public String loginWithReason(String reason) {
        return oauth.frontendUrl("/signin?external=" + reason);
    }

    public String linkedSettings(String username) {
        return oauth.frontendUrl("/u/" + username + "?aba=configuracoes&external=linked");
    }

    public String settingsConflict() {
        return oauth.frontendUrl("/settings?external=conflict");
    }
}
