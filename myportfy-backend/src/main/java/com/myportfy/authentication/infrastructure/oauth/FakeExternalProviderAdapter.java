package com.myportfy.authentication.infrastructure.oauth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.application.ExternalIdentityProvider;
import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.application.StartExternalLogin;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.OAuthProperties;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Adaptador do provedor falso (perfis test/e2e): a "troca do
 * código" resolve o perfil que a página de autorização do falso
 * embutiu no código, conferindo o desafio PKCE como um provedor
 * real faria — verificador errado, troca recusada. Nunca é
 * registrado fora dos perfis de teste.
 */
@Component
@Profile({"test", "e2e"})
public class FakeExternalProviderAdapter implements ExternalIdentityProvider {

    static final String CODE_PREFIX = "fake.";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final OAuthProperties oauth;

    public FakeExternalProviderAdapter(OAuthProperties oauth) {
        this.oauth = oauth;
    }

    /** Perfil + desafio PKCE que a página falsa coloca no código. */
    public record FakeCode(String sub, String name, String email, boolean verified, String picture, String challenge) {}

    @Override
    public ExternalProvider provider() {
        return ExternalProvider.FAKE;
    }

    @Override
    public String authorizationUrl(String state, String codeChallenge, String nonce, String redirectUri) {
        // A página falsa mora no próprio back: a URL parte da base
        // pública para o navegador atravessar o mesmo proxy do
        // início do fluxo (caminho relativo resolveria fora do /api).
        String base = oauth.publicBaseUrl().endsWith("/")
                ? oauth.publicBaseUrl().substring(0, oauth.publicBaseUrl().length() - 1)
                : oauth.publicBaseUrl();
        return base + "/auth/fake-provider/authorize?state=" + encode(state)
                + "&redirect_uri=" + encode(redirectUri)
                + "&code_challenge=" + encode(codeChallenge)
                + "&nonce=" + encode(nonce);
    }

    @Override
    public ExternalProfile exchangeCode(String code, String codeVerifier, String redirectUri, String nonce) {
        if (code == null || !code.startsWith(CODE_PREFIX)) {
            throw new IllegalStateException("Fake provider rejected the code");
        }
        FakeCode payload;
        try {
            byte[] json = Base64.getUrlDecoder().decode(code.substring(CODE_PREFIX.length()));
            payload = objectMapper.readValue(json, FakeCode.class);
        } catch (IllegalArgumentException | IOException e) {
            throw new IllegalStateException("Fake provider rejected the code", e);
        }
        if (!StartExternalLogin.codeChallenge(codeVerifier).equals(payload.challenge())) {
            throw new IllegalStateException("Fake provider rejected the PKCE verifier");
        }
        return new ExternalProfile(
                payload.sub(), payload.name(), payload.email(), payload.verified(), payload.picture());
    }

    /** Código que a página falsa emite para o perfil escolhido. */
    public String issueCode(FakeCode payload) {
        try {
            byte[] json = objectMapper.writeValueAsBytes(payload);
            return CODE_PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(json);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Fake provider could not issue a code", e);
        }
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
