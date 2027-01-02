package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CaptchaVerifier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Desafio anti-robô nos fluxos sensíveis (#880), com a porta do
 * provedor dublada: cadastro e recuperação são obrigatórios
 * (sem token ou com token inválido, nada é criado nem enviado) e
 * o login é progressivo (exige após 3 falhas do par, sucesso
 * zera a contagem).
 */
class CaptchaFlowIntegrationTest extends IntegrationTestSupport {

    private static final String VALID_TOKEN = "token-valido";
    private static final String INVALID_TOKEN = "token-invalido";

    @MockitoBean
    private CaptchaVerifier captchaVerifier;

    @BeforeEach
    void stubVerifier() {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(true);
        lenient()
                .when(captchaVerifier.verify(anyString(), any()))
                .thenAnswer(invocation -> VALID_TOKEN.equals(invocation.getArgument(0)));
    }

    @Test
    void cadastroSemTokenRetornaCaptchaRequiredENaoCriaConta() throws Exception {
        signup("captcha-sem-tok", "captcha-sem-tok@example.com", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_REQUIRED"));

        assertThat(userRepository.findByUsernameIgnoreCase("captcha-sem-tok")).isNull();
    }

    @Test
    void cadastroComTokenInvalidoRetornaCaptchaInvalidENaoCriaConta() throws Exception {
        signup("captcha-tok-ruim", "captcha-tok-ruim@example.com", INVALID_TOKEN)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_INVALID"));

        assertThat(userRepository.findByUsernameIgnoreCase("captcha-tok-ruim")).isNull();
    }

    @Test
    void cadastroComTokenValidoCriaConta() throws Exception {
        signup("captcha-tok-bom", "captcha-tok-bom@example.com", VALID_TOKEN).andExpect(status().isCreated());

        assertThat(userRepository.findByUsernameIgnoreCase("captcha-tok-bom")).isNotNull();
    }

    @Test
    void recuperacaoSemTokenNaoDisparaEmail() throws Exception {
        signup("captcha-forgot", "captcha-forgot@example.com", VALID_TOKEN).andExpect(status().isCreated());
        clearInvocations(emailService);

        mockMvc.perform(post("/auth/forgot-password").param("email", "captcha-forgot@example.com"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_REQUIRED"));

        verify(emailService, never()).sendResetPassword(any(User.class));
    }

    @Test
    void recuperacaoComTokenInvalidoNaoDisparaEmail() throws Exception {
        signup("captcha-forgot2", "captcha-forgot2@example.com", VALID_TOKEN).andExpect(status().isCreated());
        clearInvocations(emailService);

        mockMvc.perform(post("/auth/forgot-password")
                        .param("email", "captcha-forgot2@example.com")
                        .param("turnstileToken", INVALID_TOKEN))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_INVALID"));

        verify(emailService, never()).sendResetPassword(any(User.class));
    }

    @Test
    void recuperacaoComTokenValidoDisparaEmail() throws Exception {
        signup("captcha-forgot3", "captcha-forgot3@example.com", VALID_TOKEN).andExpect(status().isCreated());
        clearInvocations(emailService);

        mockMvc.perform(post("/auth/forgot-password")
                        .param("email", "captcha-forgot3@example.com")
                        .param("turnstileToken", VALID_TOKEN))
                .andExpect(status().isOk());

        verify(emailService).sendResetPassword(any(User.class));
    }

    @Test
    void loginExigeDesafioAposTresFalhasESucessoZeraAContagem() throws Exception {
        signup("captcha-login", "captcha-login@example.com", VALID_TOKEN).andExpect(status().isCreated());
        confirmAccount("captcha-login");

        // Abaixo do limiar, a falha é a de credencial de sempre.
        for (int i = 0; i < 3; i++) {
            loginAttempt("captcha-login", "SenhaErrada@1", null)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        }

        // No limiar: sem token, o desafio barra antes da credencial.
        loginAttempt("captcha-login", PASSWORD, null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_REQUIRED"));
        loginAttempt("captcha-login", PASSWORD, INVALID_TOKEN)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CAPTCHA_INVALID"));

        // Token válido + senha certa entra — e zera a contagem:
        // a falha seguinte volta a ser 401 comum, sem desafio.
        loginAttempt("captcha-login", PASSWORD, VALID_TOKEN).andExpect(status().isOk());
        loginAttempt("captcha-login", "SenhaErrada@1", null)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void desafioDesligadoNaoExigeTokenEmNenhumFluxo() throws Exception {
        lenient().when(captchaVerifier.isEnabled()).thenReturn(false);

        signup("captcha-off", "captcha-off@example.com", null).andExpect(status().isCreated());
        mockMvc.perform(post("/auth/forgot-password").param("email", "captcha-off@example.com"))
                .andExpect(status().isOk());
    }

    private ResultActions signup(String username, String email, String token) throws Exception {
        String tokenField = token == null ? "" : ", \"turnstileToken\": \"" + token + "\"";
        String body =
                """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"%s
                }
                """
                        .formatted(email, username, PASSWORD, PASSWORD, tokenField);
        return mockMvc.perform(
                post("/users").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions loginAttempt(String username, String password, String token) throws Exception {
        String tokenField = token == null ? "" : ", \"turnstileToken\": \"" + token + "\"";
        String body = "{\"username\": \"%s\", \"password\": \"%s\"%s}".formatted(username, password, tokenField);
        return mockMvc.perform(
                post("/login").contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
