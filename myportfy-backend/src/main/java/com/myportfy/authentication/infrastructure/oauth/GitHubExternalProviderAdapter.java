package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.application.ExternalIdentityProvider;
import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.GitHubOAuthProperties;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Adaptador GitHub (#460): OAuth2 sem OIDC, com PKCE. Só existe
 * como bean com {@code OAUTH_GITHUB_CLIENT_ID} e
 * {@code OAUTH_GITHUB_CLIENT_SECRET} no ambiente. O token de
 * acesso vive só dentro da troca, para ler o perfil e a lista de
 * e-mails pela API do GitHub — nunca sai do adaptador, nunca é
 * persistido ou logado. Como e-mail da conta vale apenas o
 * primário: verificado confirma a conta; não verificado entra no
 * fluxo normal de confirmação; sem e-mail primário, a troca é
 * recusada (conta sem e-mail não nasce).
 */
@Component
@ConditionalOnProperty(
        prefix = "oauth.github",
        name = {"client-id", "client-secret"})
public class GitHubExternalProviderAdapter implements ExternalIdentityProvider {

    private final GitHubOAuthProperties properties;
    private final RestClient http;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public GitHubExternalProviderAdapter(
            GitHubOAuthProperties properties, @Qualifier("oauthRestClient") RestClient http) {
        this.properties = properties;
        this.http = http;
    }

    @Override
    public ExternalProvider provider() {
        return ExternalProvider.GITHUB;
    }

    @Override
    public String authorizationUrl(String state, String codeChallenge, String nonce, String redirectUri) {
        return UriComponentsBuilder.fromUriString(properties.authorizationUri())
                .queryParam("client_id", properties.clientId())
                .queryParam("redirect_uri", redirectUri)
                .queryParam("scope", "read:user user:email")
                .queryParam("state", state)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("code_challenge_method", "S256")
                .build()
                .encode()
                .toUriString();
    }

    @Override
    public ExternalProfile exchangeCode(String code, String codeVerifier, String redirectUri, String nonce) {
        String accessToken = exchangeForAccessToken(code, codeVerifier, redirectUri);
        JsonNode user = getJson("/user", accessToken);
        JsonNode emails = getJson("/user/emails", accessToken);

        String email = null;
        boolean emailVerified = false;
        for (JsonNode entry : emails) {
            if (!entry.path("primary").asBoolean(false)) {
                continue;
            }
            email = entry.path("email").asText(null);
            emailVerified = entry.path("verified").asBoolean(false);
            break;
        }
        if (email == null || email.isBlank()) {
            throw new IllegalStateException("github_email_unavailable");
        }
        String login = user.path("login").asText();
        String name = user.path("name").asText(null);
        return new ExternalProfile(
                user.path("id").asText(),
                name == null || name.isBlank() ? login : name,
                email,
                emailVerified,
                user.path("avatar_url").asText(null));
    }

    private String exchangeForAccessToken(String code, String codeVerifier, String redirectUri) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", properties.clientId());
        form.add("client_secret", properties.clientSecret());
        form.add("code", code);
        form.add("redirect_uri", redirectUri);
        form.add("code_verifier", codeVerifier);
        try {
            String body = http.post()
                    .uri(properties.tokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(form)
                    .retrieve()
                    .body(String.class);
            String token = objectMapper.readTree(body).path("access_token").asText(null);
            if (token == null || token.isBlank()) {
                throw new IllegalStateException("github_exchange_invalid_response");
            }
            return token;
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("github_exchange_failed", e);
        }
    }

    private JsonNode getJson(String path, String accessToken) {
        try {
            String body = http.get()
                    .uri(properties.apiBaseUri() + path)
                    .header("Authorization", "Bearer " + accessToken)
                    .header("Accept", "application/vnd.github+json")
                    .retrieve()
                    .body(String.class);
            return objectMapper.readTree(body);
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("github_api_failed", e);
        }
    }
}
