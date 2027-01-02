package com.myportfy.authentication.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Bases públicas do login social (env OAUTH_PUBLIC_BASE_URL /
 * OAUTH_FRONTEND_BASE_URL). A redirect URI registrada em cada
 * provedor é montada da base pública, nunca da requisição: atrás do
 * proxy do Netlify, a requisição chega com host e caminho do Render
 * e a URI sairia diferente da registrada. Os destinos pós-login são
 * caminhos internos fixos sob a base do front — sem parâmetro de
 * destino livre (sem open redirect).
 */
@ConfigurationProperties("oauth")
public record OAuthProperties(
        @DefaultValue("http://localhost:8080") String publicBaseUrl,
        @DefaultValue("http://localhost:5173") String frontendBaseUrl,
        @DefaultValue("/auth/oauth") String pendingCookiePath) {

    /** Redirect URI do provedor: base pública + caminho do callback. */
    public String redirectUri(String providerPath) {
        return stripTrailingSlash(publicBaseUrl) + "/auth/oauth/" + providerPath + "/callback";
    }

    /** Destino interno do front depois do callback. */
    public String frontendUrl(String path) {
        return stripTrailingSlash(frontendBaseUrl) + path;
    }

    private static String stripTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
