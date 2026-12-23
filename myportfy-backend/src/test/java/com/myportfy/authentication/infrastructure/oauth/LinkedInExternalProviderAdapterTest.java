package com.myportfy.authentication.infrastructure.oauth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.infrastructure.LinkedInOAuthProperties;
import io.jsonwebtoken.Jwts;
import java.math.BigInteger;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Adaptador LinkedIn com dublês HTTP: troca, JWKS e userinfo
 * respondidos localmente; o ID token é assinado com uma chave RSA
 * gerada no teste e publicado no JWKS falso — assinatura, nonce,
 * {@code sub} do userinfo e e-mail verificado são o que se prova.
 */
class LinkedInExternalProviderAdapterTest {

    private static final String ISSUER = "https://www.linkedin.com";
    private static final String CLIENT_ID = "client-123";
    private static final String JWKS_URI = "https://www.linkedin.com/oauth/openid/jwks";
    private static final String TOKEN_URI = "https://www.linkedin.com/oauth/v2/accessToken";
    private static final String USERINFO_URI = "https://api.linkedin.com/v2/userinfo";

    private MockRestServiceServer server;
    private LinkedInExternalProviderAdapter adapter;
    private RSAPrivateKey privateKey;
    private String jwksJson;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair pair = generator.generateKeyPair();
        privateKey = (RSAPrivateKey) pair.getPrivate();
        RSAPublicKey publicKey = (RSAPublicKey) pair.getPublic();
        jwksJson = "{\"keys\":[{\"kty\":\"RSA\",\"kid\":\"test-key\",\"use\":\"sig\",\"n\":\""
                + base64Url(publicKey.getModulus())
                + "\",\"e\":\""
                + base64Url(publicKey.getPublicExponent())
                + "\"}]}";

        LinkedInOAuthProperties properties = new LinkedInOAuthProperties(
                CLIENT_ID,
                "secret-xyz",
                "https://www.linkedin.com/oauth/v2/authorization",
                TOKEN_URI,
                USERINFO_URI,
                JWKS_URI,
                ISSUER);
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        RestClient http = builder.build();
        adapter = new LinkedInExternalProviderAdapter(properties, http, new OidcIdTokenVerifier(http));
    }

    @Test
    void urlDeAutorizacaoCarregaEscoposOidcENonceSemPkce() {
        String url = adapter.authorizationUrl("state-1", "challenge-ignorado", "nonce-1", "https://front.example/cb");

        assertThat(url)
                .startsWith("https://www.linkedin.com/oauth/v2/authorization")
                .contains("response_type=code")
                .contains("client_id=" + CLIENT_ID)
                .contains("scope=openid%20profile%20email")
                .contains("state=state-1")
                .contains("nonce=nonce-1")
                .doesNotContain("code_challenge");
    }

    @Test
    void trocaValidaIdTokenEPegaPerfilDoUserinfo() {
        expectExchange(
                idToken("nonce-1", true),
                "{\"sub\":\"li-123\",\"name\":\"Maria LinkedIn\",\"email\":\"maria@example.com\","
                        + "\"email_verified\":true,\"picture\":\"https://media.example/maria.png\"}");

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier", "https://front.example/cb", "nonce-1");

        assertThat(profile.providerUserId()).isEqualTo("li-123");
        assertThat(profile.name()).isEqualTo("Maria LinkedIn");
        assertThat(profile.email()).isEqualTo("maria@example.com");
        assertThat(profile.emailVerified()).isTrue();
        assertThat(profile.pictureUrl()).isEqualTo("https://media.example/maria.png");
        server.verify();
    }

    @Test
    void emailNaoVerificadoNoUserinfoNaoConfirmaAConta() {
        expectExchange(
                idToken("nonce-1", false),
                "{\"sub\":\"li-123\",\"name\":\"Maria\",\"email\":\"maria@example.com\",\"email_verified\":false}");

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier", "https://front.example/cb", "nonce-1");

        assertThat(profile.emailVerified()).isFalse();
    }

    @Test
    void nonceDivergenteNoIdTokenERecusado() {
        expectExchange(
                idToken("nonce-de-outro-fluxo", true),
                "{\"sub\":\"li-123\",\"name\":\"Maria\",\"email\":\"maria@example.com\",\"email_verified\":true}");

        assertThatThrownBy(() -> adapter.exchangeCode("code-1", "verifier", "https://front.example/cb", "nonce-1"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("linkedin_id_token_nonce");
    }

    private void expectExchange(String idToken, String userinfoJson) {
        server.expect(requestTo(TOKEN_URI))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"access_token\":\"token-de-teste\",\"id_token\":\"" + idToken + "\"}",
                        MediaType.APPLICATION_JSON));
        server.expect(requestTo(JWKS_URI))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(jwksJson, MediaType.APPLICATION_JSON));
        server.expect(requestTo(USERINFO_URI))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer token-de-teste"))
                .andRespond(withSuccess(userinfoJson, MediaType.APPLICATION_JSON));
    }

    private String idToken(String nonce, boolean emailVerified) {
        Instant now = Instant.now();
        return Jwts.builder()
                .header()
                .keyId("test-key")
                .and()
                .issuer(ISSUER)
                .audience()
                .add(CLIENT_ID)
                .and()
                .subject("li-123")
                .claim("name", "Maria LinkedIn")
                .claim("email", "maria@example.com")
                .claim("email_verified", emailVerified)
                .claim("picture", "https://media.example/maria.png")
                .claim("nonce", nonce)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(600)))
                .signWith(privateKey, Jwts.SIG.RS256)
                .compact();
    }

    private static String base64Url(BigInteger value) {
        byte[] bytes = value.toByteArray();
        int offset = bytes.length > 1 && bytes[0] == 0 ? 1 : 0;
        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(java.util.Arrays.copyOfRange(bytes, offset, bytes.length));
    }
}
