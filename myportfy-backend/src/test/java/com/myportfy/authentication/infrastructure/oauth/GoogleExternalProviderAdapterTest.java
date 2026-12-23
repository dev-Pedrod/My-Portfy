package com.myportfy.authentication.infrastructure.oauth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.myportfy.authentication.application.ExternalProfile;
import com.myportfy.authentication.infrastructure.GoogleOAuthProperties;
import io.jsonwebtoken.Jwts;
import java.math.BigInteger;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Adaptador Google com dublês HTTP: a troca responde um ID token
 * assinado por uma chave de teste e o JWKS servido expõe a chave
 * pública dela — assinatura, emissor, audiência e nonce são
 * verificados de verdade, sem rede.
 */
class GoogleExternalProviderAdapterTest {

    private static final String TOKEN_URI = "https://oauth2.googleapis.com/token";
    private static final String JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
    private static final String NONCE = "nonce-da-tentativa";

    private KeyPair keyPair;
    private MockRestServiceServer server;
    private GoogleExternalProviderAdapter adapter;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keyPair = generator.generateKeyPair();

        GoogleOAuthProperties properties = new GoogleOAuthProperties(
                "client-123",
                "secret-xyz",
                "https://accounts.google.com/o/oauth2/v2/auth",
                TOKEN_URI,
                JWKS_URI,
                "https://accounts.google.com");
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        RestClient http = builder.build();
        adapter = new GoogleExternalProviderAdapter(properties, http, new GoogleIdTokenVerifier(properties, http));
    }

    @Test
    void urlDeAutorizacaoCarregaPkceNonceEEscopoMinimo() {
        String url = adapter.authorizationUrl(
                "state-1", "challenge-1", NONCE, "https://front.example/api/auth/oauth/google/callback");

        assertThat(url)
                .startsWith("https://accounts.google.com/o/oauth2/v2/auth")
                .contains("client_id=client-123")
                .contains("response_type=code")
                .contains("scope=openid%20profile%20email")
                .contains("state=state-1")
                .contains("code_challenge=challenge-1")
                .contains("code_challenge_method=S256")
                .contains("nonce=" + NONCE)
                .contains("access_type=online");
    }

    @Test
    void trocaValidaIdTokenERetornaPerfil() {
        expectTokenExchange(idToken(NONCE, true));
        expectJwks();

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", NONCE);

        assertThat(profile.providerUserId()).isEqualTo("google-sub-1");
        assertThat(profile.name()).isEqualTo("Maria Teste");
        assertThat(profile.email()).isEqualTo("maria@example.com");
        assertThat(profile.emailVerified()).isTrue();
        assertThat(profile.pictureUrl()).isEqualTo("https://lh3.example/photo.jpg");
        server.verify();
    }

    @Test
    void nonceDivergenteRecusaOToken() {
        expectTokenExchange(idToken("nonce-de-outra-tentativa", true));
        expectJwks();

        assertThatThrownBy(() -> adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", NONCE))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("google_id_token_nonce");
    }

    @Test
    void emailNaoVerificadoChegaComoNaoVerificado() {
        expectTokenExchange(idToken(NONCE, false));
        expectJwks();

        ExternalProfile profile = adapter.exchangeCode("code-1", "verifier-1", "https://front.example/cb", NONCE);

        assertThat(profile.emailVerified()).isFalse();
    }

    private void expectTokenExchange(String idToken) {
        server.expect(requestTo(TOKEN_URI))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"id_token\":\"" + idToken + "\",\"access_token\":\"nao-usado\"}",
                        MediaType.APPLICATION_JSON));
    }

    private void expectJwks() {
        RSAPublicKey publicKey = (RSAPublicKey) keyPair.getPublic();
        String jwks = "{\"keys\":[{\"kty\":\"RSA\",\"kid\":\"kid-teste\",\"use\":\"sig\",\"alg\":\"RS256\",\"n\":\""
                + base64Url(publicKey.getModulus())
                + "\",\"e\":\""
                + base64Url(publicKey.getPublicExponent())
                + "\"}]}";
        server.expect(requestTo(JWKS_URI)).andRespond(withSuccess(jwks, MediaType.APPLICATION_JSON));
    }

    private String idToken(String nonce, boolean emailVerified) {
        Instant now = Instant.now();
        return Jwts.builder()
                .header()
                .keyId("kid-teste")
                .and()
                .issuer("https://accounts.google.com")
                .audience()
                .add("client-123")
                .and()
                .subject("google-sub-1")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(3600)))
                .claims(Map.of(
                        "nonce", nonce,
                        "name", "Maria Teste",
                        "email", "maria@example.com",
                        "email_verified", emailVerified,
                        "picture", "https://lh3.example/photo.jpg"))
                .signWith((RSAPrivateKey) keyPair.getPrivate(), Jwts.SIG.RS256)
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
