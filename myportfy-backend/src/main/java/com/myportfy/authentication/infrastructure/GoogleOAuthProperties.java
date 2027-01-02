package com.myportfy.authentication.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configuração do provedor Google (#459), só por env:
 * {@code OAUTH_GOOGLE_CLIENT_ID} / {@code OAUTH_GOOGLE_CLIENT_SECRET}.
 * Sem os dois, o adaptador nem é registrado e o Google não aparece
 * em tela nenhuma. Endpoints têm os valores reais do Google como
 * padrão; são configuráveis para os testes apontarem para um dublê
 * local, nunca para outro provedor.
 */
@ConfigurationProperties("oauth.google")
public record GoogleOAuthProperties(
        String clientId,
        String clientSecret,
        @DefaultValue("https://accounts.google.com/o/oauth2/v2/auth") String authorizationUri,
        @DefaultValue("https://oauth2.googleapis.com/token") String tokenUri,
        @DefaultValue("https://www.googleapis.com/oauth2/v3/certs") String jwkSetUri,
        @DefaultValue("https://accounts.google.com") String issuer) {

    public boolean configured() {
        return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
    }
}
