package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorizationStore;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fluxo de login social (#458) de ponta a ponta com o provedor
 * falso: início → página do provedor → callback, conferindo
 * cadastro, login, vínculo, conflito e as recusas de segurança.
 */
class ExternalLoginIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ExternalIdentityRepository identities;

    /** Resultado de dirigir o fluxo até o callback. */
    private record FlowResult(MvcResult callback) {

        String location() {
            return callback.getResponse().getHeader("Location");
        }

        Cookie authCookie() {
            return callback.getResponse().getCookie(JwtTokenService.COOKIE_NAME);
        }
    }

    private FlowResult driveFlow(Map<String, String> scenario, Cookie session) throws Exception {
        return driveFlow(scenario, session, session);
    }

    private FlowResult driveFlow(Map<String, String> scenario, Cookie session, Cookie sessionAtCallback)
            throws Exception {
        var authorize = get("/auth/oauth/fake/authorize");
        if (session != null) {
            authorize.cookie(session);
        }
        if (scenario.containsKey("intent")) {
            authorize.param("intent", scenario.get("intent"));
        }
        MvcResult start =
                mockMvc.perform(authorize).andExpect(status().isFound()).andReturn();
        Cookie pending = start.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        assertThat(pending).isNotNull();
        Map<String, String> providerParams = queryOf(start.getResponse().getHeader("Location"));
        var fakeAuthorize = get("/auth/fake-provider/authorize")
                .param("state", providerParams.get("state"))
                .param("redirect_uri", providerParams.get("redirect_uri"))
                .param("code_challenge", providerParams.get("code_challenge"))
                .param("email", scenario.get("email"))
                .param("name", scenario.getOrDefault("name", "Maria Fake"))
                .param("sub", scenario.getOrDefault("sub", "fake-sub-1"));
        if (scenario.containsKey("verified")) {
            fakeAuthorize.param("verified", scenario.get("verified"));
        }
        MvcResult issued =
                mockMvc.perform(fakeAuthorize).andExpect(status().isFound()).andReturn();
        URI callbackUri = URI.create(issued.getResponse().getHeader("Location"));
        Map<String, String> callbackParams = queryOf(callbackUri.toString());
        var callbackRequest = get(callbackUri.getPath())
                .param("code", callbackParams.get("code"))
                .param("state", callbackParams.get("state"))
                .cookie(pending);
        if (sessionAtCallback != null) {
            callbackRequest.cookie(sessionAtCallback);
        }
        MvcResult callback =
                mockMvc.perform(callbackRequest).andExpect(status().isFound()).andReturn();
        return new FlowResult(callback);
    }

    private static Map<String, String> queryOf(String url) {
        Map<String, String> params = new HashMap<>();
        String query = URI.create(url).getRawQuery();
        if (query == null) {
            return params;
        }
        for (String pair : query.split("&")) {
            int idx = pair.indexOf('=');
            params.put(
                    URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8),
                    URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8));
        }
        return params;
    }

    @Test
    void cadastroComEmailVerificadoCriaContaConfirmadaESessao() throws Exception {
        FlowResult result = driveFlow(Map.of("email", "maria.fake@example.com", "verified", "true"), null);

        assertThat(result.location()).endsWith("/feed");
        assertThat(result.authCookie()).isNotNull();
        User created = userRepository.findByEmailIgnoreCase("maria.fake@example.com");
        assertThat(created).isNotNull();
        assertThat(created.getIsEmailEnabled()).isTrue();
        assertThat(created.getPassword()).isNull();
        assertThat(created.getUsername()).isEqualTo("maria.fake");
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-1"))
                .isPresent()
                .get()
                .extracting(identity -> identity.getUserId())
                .isEqualTo(created.getId());
    }

    // #963: a sugestão de username do login social segue a régua do
    // cadastro comum — base de 2 caracteres é completada com sufixo.
    @Test
    void cadastroSocialComBaseCurtaGeraUsernameDentroDaRegua() throws Exception {
        FlowResult result = driveFlow(
                Map.of("email", "ab@example.com", "name", "Ab", "sub", "fake-sub-ab", "verified", "true"), null);

        assertThat(result.location()).endsWith("/feed");
        User created = userRepository.findByEmailIgnoreCase("ab@example.com");
        assertThat(created).isNotNull();
        assertThat(created.getUsername()).isEqualTo("ab2");
    }

    // #963: e-mail cuja parte local é nome reservado não vira @feed.
    @Test
    void cadastroSocialComEmailReservadoNaoGeraUsernameReservado() throws Exception {
        FlowResult result = driveFlow(
                Map.of("email", "feed@example.com", "name", "Feed", "sub", "fake-sub-feed", "verified", "true"), null);

        assertThat(result.location()).endsWith("/feed");
        User created = userRepository.findByEmailIgnoreCase("feed@example.com");
        assertThat(created).isNotNull();
        assertThat(created.getUsername()).isEqualTo("feed2");
    }

    @Test
    void loginRepeteSemDuplicarContaNemIdentidade() throws Exception {
        driveFlow(Map.of("email", "maria.fake@example.com", "verified", "true"), null);
        User first = userRepository.findByEmailIgnoreCase("maria.fake@example.com");

        FlowResult second = driveFlow(Map.of("email", "maria.fake@example.com", "verified", "true"), null);

        assertThat(second.authCookie()).isNotNull();
        assertThat(userRepository
                        .findByEmailIgnoreCase("maria.fake@example.com")
                        .getId())
                .isEqualTo(first.getId());
        assertThat(identities.findAllByUserIdOrderByCreatedAtAsc(first.getId())).hasSize(1);
        assertThat(identities
                        .findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-1")
                        .orElseThrow()
                        .getLastLoginAt())
                .isNotNull();
    }

    // NOT_SUPPORTED: o e-mail de confirmação do cadastro social sai em
    // AFTER_COMMIT (P1 da rodada 2); com a transação de teste aberta, o
    // commit nunca acontece e o envio não dispara. Sem ela, a transação
    // do próprio fluxo comita e o envio ocorre — e os dados persistem,
    // então a limpeza é manual no finally.
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cadastroComEmailNaoVerificadoNaoConfirmaAConta() throws Exception {
        try {
            FlowResult result = driveFlow(Map.of("email", "bia.fake@example.com"), null);

            assertThat(result.authCookie()).isNotNull();
            User created = userRepository.findByEmailIgnoreCase("bia.fake@example.com");
            assertThat(created.getIsEmailEnabled()).isFalse();
            // Cai no fluxo normal: e-mail de confirmação disparado após o commit.
            verify(emailService).sendAccountConfirmation(any(User.class));
        } finally {
            User created = userRepository.findByEmailIgnoreCase("bia.fake@example.com");
            if (created != null) {
                identities.deleteAll(identities.findAllByUserIdOrderByCreatedAtAsc(created.getId()));
                userRepository.delete(created);
            }
        }
    }

    @Test
    void emailVerificadoComContaConfirmadaVinculaEEntra() throws Exception {
        registerUser("dona", "dona@example.com");
        confirmAccount("dona");

        FlowResult result =
                driveFlow(Map.of("email", "dona@example.com", "sub", "fake-sub-dona", "verified", "true"), null);

        assertThat(result.location()).contains("/feed");
        assertThat(result.authCookie()).isNotNull();
        // O vínculo nasce no primeiro login e vale para os próximos.
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-dona"))
                .isPresent();

        FlowResult second =
                driveFlow(Map.of("email", "dona@example.com", "sub", "fake-sub-dona", "verified", "true"), null);
        assertThat(second.location()).contains("/feed");
        assertThat(second.authCookie()).isNotNull();
    }

    // Regressão da #579 — coberto por este teste (auditoria #734).
    @Test
    void emailNaoVerificadoComContaConfirmadaSegueConflito() throws Exception {
        registerUser("dona2", "dona2@example.com");
        confirmAccount("dona2");

        FlowResult result = driveFlow(Map.of("email", "dona2@example.com", "sub", "fake-sub-outro2"), null);

        assertThat(result.location()).contains("/signin?external=conflict");
        assertThat(result.authCookie()).isNull();
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-outro2"))
                .isEmpty();
    }

    @Test
    void conflitoDeEmailNaoCriaSessaoNemMesclaContas() throws Exception {
        // Conta NÃO confirmada: mesmo com o e-mail verificado pelo
        // provedor, segue conflito — ninguém confirmou a posse do
        // e-mail ao criar a conta (proteção contra pré-cadastro).
        registerUser("dona", "dona@example.com");

        FlowResult result =
                driveFlow(Map.of("email", "dona@example.com", "sub", "fake-sub-outro", "verified", "true"), null);

        assertThat(result.location()).contains("/signin?external=conflict");
        assertThat(result.authCookie()).isNull();
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-outro"))
                .isEmpty();
        // A conta existente segue intacta, com a senha dela.
        assertThat(userRepository.findByUsernameIgnoreCase("dona").getPassword())
                .isNotNull();
    }

    @Test
    void stateErradoFalhaSemSessaoNemConta() throws Exception {
        MvcResult start = mockMvc.perform(get("/auth/oauth/fake/authorize"))
                .andExpect(status().isFound())
                .andReturn();
        Cookie pending = start.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        Map<String, String> providerParams = queryOf(start.getResponse().getHeader("Location"));
        MvcResult issued = mockMvc.perform(get("/auth/fake-provider/authorize")
                        .param("state", providerParams.get("state"))
                        .param("redirect_uri", providerParams.get("redirect_uri"))
                        .param("code_challenge", providerParams.get("code_challenge"))
                        .param("email", "maria.fake@example.com")
                        .param("verified", "true"))
                .andExpect(status().isFound())
                .andReturn();
        Map<String, String> callbackParams = queryOf(issued.getResponse().getHeader("Location"));

        MvcResult callback = mockMvc.perform(get("/auth/oauth/fake/callback")
                        .param("code", callbackParams.get("code"))
                        .param("state", "state-forjado")
                        .cookie(pending))
                .andExpect(status().isFound())
                .andReturn();

        assertThat(callback.getResponse().getHeader("Location")).contains("/signin?external=error");
        assertThat(callback.getResponse().getCookie(JwtTokenService.COOKIE_NAME))
                .isNull();
        assertThat(userRepository.findByEmailIgnoreCase("maria.fake@example.com"))
                .isNull();
    }

    @Test
    void cookiePendenteAdulteradoFalhaSemSessao() throws Exception {
        MvcResult start = mockMvc.perform(get("/auth/oauth/fake/authorize"))
                .andExpect(status().isFound())
                .andReturn();
        Cookie pending = start.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        String tampered = pending.getValue().substring(0, pending.getValue().length() - 2) + "xx";
        Map<String, String> providerParams = queryOf(start.getResponse().getHeader("Location"));
        MvcResult issued = mockMvc.perform(get("/auth/fake-provider/authorize")
                        .param("state", providerParams.get("state"))
                        .param("redirect_uri", providerParams.get("redirect_uri"))
                        .param("code_challenge", providerParams.get("code_challenge"))
                        .param("email", "maria.fake@example.com")
                        .param("verified", "true"))
                .andExpect(status().isFound())
                .andReturn();
        Map<String, String> callbackParams = queryOf(issued.getResponse().getHeader("Location"));

        MvcResult callback = mockMvc.perform(get("/auth/oauth/fake/callback")
                        .param("code", callbackParams.get("code"))
                        .param("state", callbackParams.get("state"))
                        .cookie(new Cookie(PendingAuthorizationStore.COOKIE_NAME, tampered)))
                .andExpect(status().isFound())
                .andReturn();

        assertThat(callback.getResponse().getHeader("Location")).contains("/signin?external=error");
        assertThat(userRepository.findByEmailIgnoreCase("maria.fake@example.com"))
                .isNull();
    }

    @Test
    void codigoComDesafioPkceDeOutraTentativaFalha() throws Exception {
        MvcResult start = mockMvc.perform(get("/auth/oauth/fake/authorize"))
                .andExpect(status().isFound())
                .andReturn();
        Cookie pending = start.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        Map<String, String> providerParams = queryOf(start.getResponse().getHeader("Location"));
        // O código é emitido contra um desafio de outra tentativa:
        // o verificador da tentativa real não confere com ele.
        MvcResult issued = mockMvc.perform(get("/auth/fake-provider/authorize")
                        .param("state", providerParams.get("state"))
                        .param("redirect_uri", providerParams.get("redirect_uri"))
                        .param("code_challenge", "desafio-de-outra-tentativa")
                        .param("email", "maria.fake@example.com")
                        .param("verified", "true"))
                .andExpect(status().isFound())
                .andReturn();
        Map<String, String> callbackParams = queryOf(issued.getResponse().getHeader("Location"));

        MvcResult callback = mockMvc.perform(get("/auth/oauth/fake/callback")
                        .param("code", callbackParams.get("code"))
                        .param("state", callbackParams.get("state"))
                        .cookie(pending))
                .andExpect(status().isFound())
                .andReturn();

        assertThat(callback.getResponse().getHeader("Location")).contains("/signin?external=error");
        assertThat(userRepository.findByEmailIgnoreCase("maria.fake@example.com"))
                .isNull();
    }

    @Test
    void vinculoLogadoGravaNaContaDaSessao() throws Exception {
        LoginResult login = registerConfirmAndLogin("joana", "joana@example.com");

        FlowResult result = driveFlow(
                Map.of(
                        "intent",
                        "link",
                        "email",
                        "joana.social@example.com",
                        "sub",
                        "fake-sub-joana",
                        "verified",
                        "true"),
                login.cookie());

        assertThat(result.location()).contains("external=linked");
        User joana = userRepository.findByUsernameIgnoreCase("joana");
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-joana"))
                .isPresent()
                .get()
                .extracting(identity -> identity.getUserId())
                .isEqualTo(joana.getId());
        mockMvc.perform(get("/users/me/external-identities").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].provider").value("FAKE"))
                .andExpect(jsonPath("$[0].emailAtLink").value("joana.social@example.com"));
    }

    // Regressão da #503 — coberto por este teste (auditoria #734).
    @Test
    void vinculoSemSessaoNoCallbackERecusado() throws Exception {
        LoginResult login = registerConfirmAndLogin("marina", "marina@example.com");

        FlowResult result = driveFlow(
                Map.of(
                        "intent",
                        "link",
                        "email",
                        "marina.social@example.com",
                        "sub",
                        "fake-sub-marina",
                        "verified",
                        "true"),
                login.cookie(),
                null);

        assertThat(result.location()).contains("/signin?external=error");
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-marina"))
                .isEmpty();
    }

    @Test
    void vinculoComSessaoDeOutroUsuarioNoCallbackERecusado() throws Exception {
        LoginResult dona = registerConfirmAndLogin("dona", "dona@example.com");
        LoginResult outra = registerConfirmAndLogin("outra", "outra@example.com");

        FlowResult result = driveFlow(
                Map.of(
                        "intent",
                        "link",
                        "email",
                        "dona.social@example.com",
                        "sub",
                        "fake-sub-dona",
                        "verified",
                        "true"),
                dona.cookie(),
                outra.cookie());

        assertThat(result.location()).contains("/signin?external=error");
        assertThat(identities.findByProviderAndProviderUserId(ExternalProvider.FAKE, "fake-sub-dona"))
                .isEmpty();
    }

    @Test
    void logoutExpiraCookiePendenteOAuth() throws Exception {
        LoginResult login = registerConfirmAndLogin("luisa", "luisa@example.com");
        MvcResult start = mockMvc.perform(get("/auth/oauth/fake/authorize")
                        .param("intent", "link")
                        .cookie(login.cookie()))
                .andExpect(status().isFound())
                .andReturn();
        Cookie pending = start.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        assertThat(pending).isNotNull();

        MvcResult logout = mockMvc.perform(
                        post("/auth/logout").cookie(login.cookie()).cookie(pending))
                .andExpect(status().isNoContent())
                .andReturn();

        Cookie cleared = logout.getResponse().getCookie(PendingAuthorizationStore.COOKIE_NAME);
        assertThat(cleared).isNotNull();
        assertThat(cleared.getMaxAge()).isEqualTo(0);
    }

    @Test
    void desvincularUltimoMeioDeEntradaERecusado() throws Exception {
        FlowResult signup = driveFlow(Map.of("email", "solo.fake@example.com", "verified", "true"), null);

        mockMvc.perform(delete("/users/me/external-identities/FAKE").cookie(signup.authCookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("LAST_LOGIN_METHOD"));
        assertThat(identities.countByUserId(userRepository
                        .findByEmailIgnoreCase("solo.fake@example.com")
                        .getId()))
                .isEqualTo(1);
    }

    @Test
    void desvincularComSenhaFunciona() throws Exception {
        LoginResult login = registerConfirmAndLogin("pedro", "pedro@example.com");
        driveFlow(
                Map.of(
                        "intent",
                        "link",
                        "email",
                        "pedro.social@example.com",
                        "sub",
                        "fake-sub-pedro",
                        "verified",
                        "true"),
                login.cookie());

        mockMvc.perform(delete("/users/me/external-identities/FAKE").cookie(login.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/users/me/external-identities").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void provedoresListaSomenteOsHabilitados() throws Exception {
        mockMvc.perform(get("/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].provider").value("FAKE"))
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/auth/oauth/google/authorize"))
                .andExpect(status().isFound())
                .andExpect(header().string(
                                "Location", org.hamcrest.Matchers.containsString("/signin?external=unavailable")));
    }
}
