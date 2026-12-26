package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.application.ExternalIdentityProvider;
import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.LinkedInOAuthProperties;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Adaptador LinkedIn (#461): Sign In with LinkedIn via OpenID
 * Connect. Só existe como bean com {@code OAUTH_LINKEDIN_CLIENT_ID}
 * e {@code OAUTH_LINKEDIN_CLIENT_SECRET} no ambiente. O produto
 * OIDC do LinkedIn não suporta PKCE — a autenticação da troca é o
 * client secret no servidor; state e nonce seguem valendo. O ID
 * token é validado (assinatura, emissor, audiência, expiração e
 * nonce) e o perfil vem do userinfo, com o {@code sub} conferido
 * contra o do token. Nenhum token é persistido ou logado.
 */
@Component
@ConditionalOnProperty(
        prefix = "oauth.linkedin",
        name = {"client-id", "client-secret"})
public class LinkedInExternalProviderAdapter implements ExternalIdentityProvider {

    private final LinkedInOAuthProperties properties;
    private final RestClient http;
    private final OidcIdTokenVerifier idTokenVerifier;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public LinkedInExternalProviderAdapter(
            LinkedInOAuthProperties properties,
            @Qualifier("oauthRestClient") RestClient http,
            OidcIdTokenVerifier idTokenVerifier) {
        this.properties = properties;
        this.http = http;
        this.idTokenVerifier = idTokenVerifier;
    }

    @Override
    public ExternalProvider provider() {
        return ExternalProvider.LINKEDIN;
    }

    @Override
    public String authorizationUrl(String state, String codeChallenge, String nonce, String redirectUri) {
        return UriComponentsBuilder.fromUriString(properties.authorizationUri())
                .queryParam("response_type", "code")
                .queryParam("client_id", properties.clientId())
                .queryParam("redirect_uri", redirectUri)
                .queryParam("scope", "openid profile email")
                .queryParam("state", state)
                .queryParam("nonce", nonce)
                .build()
                .encode()
                .toUriString();
    }

    @Override
    public ExternalProfile exchangeCode(String code, String codeVerifier, String redirectUri, String nonce) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("code", code);
        form.add("client_id", properties.clientId());
        form.add("client_secret", properties.clientSecret());
        form.add("redirect_uri", redirectUri);
        JsonNode tokenResponse;
        try {
            String body = http.post()
                    .uri(properties.tokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(String.class);
            tokenResponse = objectMapper.readTree(body);
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("linkedin_exchange_failed", e);
        }
        String idToken = tokenResponse.path("id_token").asText(null);
        String accessToken = tokenResponse.path("access_token").asText(null);
        if (idToken == null || accessToken == null) {
            throw new IllegalStateException("linkedin_exchange_invalid_response");
        }
        Claims claims = idTokenVerifier.verify(
                new OidcIdTokenVerifier.Config(
                        properties.issuer(), properties.clientId(), properties.jwkSetUri(), "linkedin"),
                idToken,
                nonce);
        JsonNode userinfo = fetchUserinfo(accessToken);
        String subject = userinfo.path("sub").asText(null);
        if (subject == null || !subject.equals(claims.getSubject())) {
            throw new IllegalStateException("linkedin_subject_mismatch");
        }
        return new ExternalProfile(
                subject,
                textOr(userinfo, "name", claims.get("name", String.class)),
                textOr(userinfo, "email", claims.get("email", String.class)),
                verifiedOr(userinfo, claims),
                textOr(userinfo, "picture", claims.get("picture", String.class)));
    }

    private JsonNode fetchUserinfo(String accessToken) {
        try {
            String body = http.get()
                    .uri(properties.userinfoUri())
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve()
                    .body(String.class);
            return objectMapper.readTree(body);
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("linkedin_userinfo_failed", e);
        }
    }

    private static String textOr(JsonNode node, String field, String fallback) {
        String value = node.path(field).asText(null);
        return value == null || value.isBlank() ? fallback : value;
    }

    private static boolean verifiedOr(JsonNode userinfo, Claims claims) {
        JsonNode verified = userinfo.path("email_verified");
        if (verified.isBoolean()) {
            return verified.asBoolean();
        }
        Object claim = claims.get("email_verified");
        return claim instanceof Boolean value && value;
    }
}
