package com.myportfy.authentication.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configuração do provedor GitHub (#460), só por env:
 * {@code OAUTH_GITHUB_CLIENT_ID} / {@code OAUTH_GITHUB_CLIENT_SECRET}.
 * Sem os dois, o adaptador nem é registrado e o GitHub não aparece
 * em tela nenhuma. Endpoints têm os valores reais do GitHub como
 * padrão; são configuráveis para os testes apontarem para um dublê
 * local, nunca para outro provedor.
 */
@ConfigurationProperties("oauth.github")
public record GitHubOAuthProperties(
        String clientId,
        String clientSecret,
        @DefaultValue("https://github.com/login/oauth/authorize") String authorizationUri,
        @DefaultValue("https://github.com/login/oauth/access_token") String tokenUri,
        @DefaultValue("https://api.github.com") String apiBaseUri) {

    public boolean configured() {
        return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
    }
}
