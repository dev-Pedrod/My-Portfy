package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

class AuthFlowIntegrationTest extends IntegrationTestSupport {

    @Test
    // NOT_SUPPORTED: o listener de confirmação é AFTER_COMMIT com
    // fallback sem transação (P1 da rodada 2); com a transação de teste
    // aberta, o cadastro por senha — que em produção não tem transação
    // ambiente — não refletiria o comportamento real. Limpeza manual.
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cadastroDeUsuarioDisparaConfirmacaoPorEmail() throws Exception {
        try {
            registerUser("maria", "maria@example.com");

            User saved = userRepository.findByUsernameIgnoreCase("maria");
            assertThat(saved).isNotNull();
            assertThat(saved.getIsEmailEnabled()).isFalse();
            // Senha gravada com BCrypt, nunca em texto puro.
            assertThat(saved.getPassword()).startsWith("$2").isNotEqualTo(PASSWORD);
            verify(emailService).sendAccountConfirmation(any(User.class));
        } finally {
            User saved = userRepository.findByUsernameIgnoreCase("maria");
            if (saved != null) {
                userRepository.delete(saved);
            }
        }
    }

    @Test
    void confirmacaoDeContaHabilitaEmailDoUsuario() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");

        User saved = userRepository.findByUsernameIgnoreCase("maria");
        assertThat(saved.getIsEmailEnabled()).isTrue();
    }

    @Test
    void loginGeraTokenSoNoCookieHttpOnlySemHeaderAuthorization() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");

        // #926: o token cru não sai mais no cabeçalho Authorization —
        // o front é cookie-only e não lia o cabeçalho.
        MvcResult result = mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"maria\", \"password\": \"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(result.getResponse().getHeader("Authorization")).isNull();
        assertThat(result.getResponse().getHeader("user_public_id")).isNotBlank();
        Cookie cookie = result.getResponse().getCookie(JwtTokenService.COOKIE_NAME);
        assertThat(cookie).isNotNull();
        assertThat(cookie.getValue()).isNotBlank();
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getPath()).isEqualTo("/");
        assertThat(cookie.getMaxAge()).isPositive();
    }

    @Test
    void loginComEmailGeraTokenECookie() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");

        // E-mail como identificador, sem diferenciar maiúsculas.
        LoginResult login = login("MARIA@EXAMPLE.COM");

        assertThat(login.token()).isNotBlank();
        assertThat(login.cookie()).isNotNull();
        assertThat(login.cookie().isHttpOnly()).isTrue();
    }

    @Test
    void acessoSemTokenEhNegado() throws Exception {
        mockMvc.perform(get("/users")).andExpect(status().isUnauthorized());
        // Leitura de conteúdo também exige login desde a #598.
        mockMvc.perform(get("/posts")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/mine")).andExpect(status().isUnauthorized());
        // Logout é idempotente: sem sessão também retorna 204 (issue #54).
        mockMvc.perform(post("/auth/logout")).andExpect(status().isNoContent());
    }

    @Test
    void acessoComCookieHttpOnlyEhAceito() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(get("/users/me").cookie(login.cookie())).andExpect(status().isOk());
    }

    @Test
    void acessoComBearerTokenContinuaAceito() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(get("/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + login.token()))
                .andExpect(status().isOk());
    }

    @Test
    void loginComSenhaErradaEhRejeitado() throws Exception {
        registerUser("maria", "maria@example.com");

        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"maria\", \"password\": \"Errada123\"}"))
                .andExpect(status().isUnauthorized());

        // Senha errada via e-mail: mesmo erro genérico, sem vazar o campo.
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"maria@example.com\", \"password\": \"Errada123\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutLimpaOCookieDeAutenticacao() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(post("/auth/logout").cookie(login.cookie()))
                .andExpect(status().isNoContent())
                .andExpect(header().string(
                                HttpHeaders.SET_COOKIE,
                                org.hamcrest.Matchers.allOf(
                                        org.hamcrest.Matchers.containsString("myportfy_token="),
                                        org.hamcrest.Matchers.containsString("Max-Age=0"))));
    }
}
