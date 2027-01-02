package com.myportfy.authentication.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configuração do provedor LinkedIn (#461), só por env:
 * {@code OAUTH_LINKEDIN_CLIENT_ID} / {@code OAUTH_LINKEDIN_CLIENT_SECRET}.
 * Sem os dois, o adaptador nem é registrado e o LinkedIn não
 * aparece em tela nenhuma. Endpoints têm os valores reais do
 * LinkedIn como padrão; são configuráveis para os testes
 * apontarem para um dublê local, nunca para outro provedor.
 */
@ConfigurationProperties("oauth.linkedin")
public record LinkedInOAuthProperties(
        String clientId,
        String clientSecret,
        @DefaultValue("https://www.linkedin.com/oauth/v2/authorization") String authorizationUri,
        @DefaultValue("https://www.linkedin.com/oauth/v2/accessToken") String tokenUri,
        @DefaultValue("https://api.linkedin.com/v2/userinfo") String userinfoUri,
        @DefaultValue("https://www.linkedin.com/oauth/openid/jwks") String jwkSetUri,
        @DefaultValue("https://www.linkedin.com") String issuer) {

    public boolean configured() {
        return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
    }
}
