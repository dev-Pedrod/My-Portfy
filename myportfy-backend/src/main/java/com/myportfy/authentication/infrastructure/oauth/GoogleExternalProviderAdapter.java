package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.application.ExternalIdentityProvider;
import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.GoogleOAuthProperties;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Adaptador Google (#459), o provedor OIDC de referência: só existe
 * como bean com {@code OAUTH_GOOGLE_CLIENT_ID} e
 * {@code OAUTH_GOOGLE_CLIENT_SECRET} no ambiente — sem os dois, o
 * Google não aparece em tela nenhuma. A troca usa o endpoint de
 * token do Google e o perfil sai do ID token verificado
 * ({@link OidcIdTokenVerifier}); o token de acesso nem é lido.
 */
@Component
@ConditionalOnProperty(
        prefix = "oauth.google",
        name = {"client-id", "client-secret"})
public class GoogleExternalProviderAdapter implements ExternalIdentityProvider {

    private final GoogleOAuthProperties properties;
    private final RestClient http;
    private final OidcIdTokenVerifier idTokens;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public GoogleExternalProviderAdapter(
            GoogleOAuthProperties properties,
            @Qualifier("oauthRestClient") RestClient http,
            OidcIdTokenVerifier idTokens) {
        this.properties = properties;
        this.http = http;
        this.idTokens = idTokens;
    }

    @Override
    public ExternalProvider provider() {
        return ExternalProvider.GOOGLE;
    }

    @Override
    public String authorizationUrl(String state, String codeChallenge, String nonce, String redirectUri) {
        return UriComponentsBuilder.fromUriString(properties.authorizationUri())
                .queryParam("client_id", properties.clientId())
                .queryParam("redirect_uri", redirectUri)
                .queryParam("response_type", "code")
                .queryParam("scope", "openid profile email")
                .queryParam("state", state)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("code_challenge_method", "S256")
                .queryParam("nonce", nonce)
                .queryParam("access_type", "online")
                .build()
                .encode()
                .toUriString();
    }

    @Override
    public ExternalProfile exchangeCode(String code, String codeVerifier, String redirectUri, String nonce) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("code", code);
        form.add("client_id", properties.clientId());
        form.add("client_secret", properties.clientSecret());
        form.add("redirect_uri", redirectUri);
        form.add("grant_type", "authorization_code");
        form.add("code_verifier", codeVerifier);
        String body;
        try {
            body = http.post()
                    .uri(properties.tokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(String.class);
        } catch (RuntimeException e) {
            throw new IllegalStateException("google_exchange_failed", e);
        }
        String idToken;
        try {
            JsonNode json = objectMapper.readTree(body);
            idToken = json.get("id_token").asText();
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("google_exchange_invalid_response", e);
        }
        io.jsonwebtoken.Claims claims = idTokens.verify(
                new OidcIdTokenVerifier.Config(
                        properties.issuer(), properties.clientId(), properties.jwkSetUri(), "google"),
                idToken,
                nonce);
        return new ExternalProfile(
                claims.getSubject(),
                claims.get("name", String.class),
                claims.get("email", String.class),
                Boolean.TRUE.equals(claims.get("email_verified")),
                claims.get("picture", String.class));
    }
}
