package com.myportfy.authentication.infrastructure.oauth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.infrastructure.GitHubOAuthProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Adaptador GitHub com dublês HTTP: troca, perfil e e-mails
 * respondidos por JSON fixo — a regra do e-mail primário
 * (verificado confirma; sem primário, recusa) é o que se prova.
 */
class GitHubExternalProviderAdapterTest {

    private static final String TOKEN_URI = "https://github.com/login/oauth/access_token";
    private static final String API = "https://api.github.com";

    private MockRestServiceServer server;
    private GitHubExternalProviderAdapter adapter;

    @BeforeEach
    void setUp() {
        GitHubOAuthProperties properties = new GitHubOAuthProperties(
                "client-123", "secret-xyz", "https://github.com/login/oauth/authorize", TOKEN_URI, API);
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        adapter = new GitHubExternalProviderAdapter(properties, builder.build());
    }

    @Test
    void urlDeAutorizacaoCarregaPkceEEscopoMinimo() {
        String url = adapter.authorizationUrl("state-1", "challenge-1", "nonce-ignorado", "https://front.example/cb");

        assertThat(url)
                .startsWith("https://github.com/login/oauth/authorize")
                .contains("client_id=client-123")
                .contains("scope=read:user%20user:email")
                .contains("state=state-1")
                .contains("code_challenge=challenge-1")
                .contains("code_challenge_method=S256")
                .doesNotContain("nonce");
    }

    @Test
    void trocaUsaEmailPrimarioVerificadoENomeDoPerfil() {
        expectExchange(
                "{\"id\":12345,\"login\":\"maria-dev\",\"name\":\"Maria Dev\",\"avatar_url\":\"https://avatars.example/maria.png\"}",
                "[{\"email\":\"secundario@example.com\",\"primary\":false,\"verified\":true},"
                        + "{\"email\":\"maria@example.com\",\"primary\":true,\"verified\":true}]");

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", "nonce");

        assertThat(profile.providerUserId()).isEqualTo("12345");
        assertThat(profile.name()).isEqualTo("Maria Dev");
        assertThat(profile.email()).isEqualTo("maria@example.com");
        assertThat(profile.emailVerified()).isTrue();
        assertThat(profile.pictureUrl()).isEqualTo("https://avatars.example/maria.png");
        server.verify();
    }

    @Test
    void primarioNaoVerificadoNaoConfirmaAContaENomeCaiParaOLogin() {
        expectExchange(
                "{\"id\":777,\"login\":\"sem-nome\",\"name\":null,\"avatar_url\":null}",
                "[{\"email\":\"pendente@example.com\",\"primary\":true,\"verified\":false}]");

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", "nonce");

        assertThat(profile.name()).isEqualTo("sem-nome");
        assertThat(profile.email()).isEqualTo("pendente@example.com");
        assertThat(profile.emailVerified()).isFalse();
    }

    @Test
    void semEmailPrimarioATrocaERecusada() {
        expectExchange(
                "{\"id\":888,\"login\":\"privado\",\"name\":\"Privado\",\"avatar_url\":null}",
                "[{\"email\":\"oculto@example.com\",\"primary\":false,\"verified\":true}]");

        assertThatThrownBy(() -> adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", "nonce"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("github_email_unavailable");
    }

    private void expectExchange(String userJson, String emailsJson) {
        server.expect(requestTo(TOKEN_URI))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"access_token\":\"token-de-teste\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(API + "/user"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer token-de-teste"))
                .andRespond(withSuccess(userJson, MediaType.APPLICATION_JSON));
        server.expect(requestTo(API + "/user/emails"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer token-de-teste"))
                .andRespond(withSuccess(emailsJson, MediaType.APPLICATION_JSON));
    }
}
