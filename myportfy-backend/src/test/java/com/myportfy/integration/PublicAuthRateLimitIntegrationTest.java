package com.myportfy.integration;

import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Endpoints publicos que disparam e-mail e o login tem teto por
 * e-mail/IP: repeticao nao vira email bombing nem forca bruta, e a
 * resposta nao revela se a conta existe.
 */
class PublicAuthRateLimitIntegrationTest extends IntegrationTestSupport {

    @Test
    void forgotPasswordUniformeEComTetoDeEnvios() throws Exception {
        registerUser("rate-forgot", "rate-forgot@example.com");
        clearInvocations(emailService);

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/auth/forgot-password")
                            .param("email", "rate-forgot@example.com"))
                    .andExpect(status().isOk());
        }
        // Teto de 3 envios/hora por e-mail+IP; o resto e descartado
        // com a mesma resposta.
        verify(emailService, times(3)).sendResetPassword(any(User.class));

        clearInvocations(emailService);
        mockMvc.perform(post("/auth/forgot-password")
                        .param("email", "ninguem-rate@example.com"))
                .andExpect(status().isOk());
        verify(emailService, never()).sendResetPassword(any(User.class));
    }

    @Test
    void reactivateSoParaContaDesativadaExistente() throws Exception {
        registerUser("rate-reactivate", "rate-reactivate@example.com");
        clearInvocations(emailService);

        // Conta ativa (nao desativada) e conta inexistente: resposta
        // uniforme, nenhum e-mail (sem relay para qualquer endereco).
        mockMvc.perform(get("/emails/send-reactivate-user")
                        .param("email", "rate-reactivate@example.com"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/emails/send-reactivate-user")
                        .param("email", "ninguem-reactivate@example.com"))
                .andExpect(status().isOk());
        verify(emailService, never()).sendEmailReactivateUser(any());
    }

    @Test
    void loginBloqueiaAposDezFalhas() throws Exception {
        registerConfirmAndLogin("rate-login", "rate-login@example.com");
        String wrong = "{\"username\": \"rate-login\", \"password\": \"Errada123\"}";
        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/login")
                            .contentType(MediaType.APPLICATION_JSON).content(wrong))
                    .andExpect(status().isUnauthorized());
        }
        String right = "{\"username\": \"rate-login\", \"password\": \""
                + PASSWORD + "\"}";
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON).content(right))
                .andExpect(status().isTooManyRequests());
    }
}
