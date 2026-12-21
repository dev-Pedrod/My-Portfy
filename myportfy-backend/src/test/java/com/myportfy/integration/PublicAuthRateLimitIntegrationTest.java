package com.myportfy.integration;

import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Endpoints publicos que disparam e-mail e o login tem teto por
 * e-mail/IP: repeticao nao vira email bombing nem forca bruta, e a
 * resposta nao revela se a conta existe.
 */
// Banco H2 proprio pelo mesmo motivo do RateLimitIntegrationTest:
// nao derrubar o schema compartilhado nem reusar IDs entre contextos.
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:publicauthdb;DB_CLOSE_DELAY=-1",
        "rate-limit.login-per-email-ip-per-minute=5",
        "rate-limit.login-per-ip-per-minute=20"
})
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
        mockMvc.perform(post("/emails/send-reactivate-user")
                        .param("email", "rate-reactivate@example.com"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/emails/send-reactivate-user")
                        .param("email", "ninguem-reactivate@example.com"))
                .andExpect(status().isOk());
        verify(emailService, never()).sendEmailReactivateUser(any());
    }

    @Test
    void loginBloqueiaAposCincoTentativasPorMinuto() throws Exception {
        registerConfirmAndLogin("rate-login", "rate-login@example.com");
        String wrong = "{\"username\": \"rate-login\", \"password\": \"Errada123\"}";
        // O login do registerConfirmAndLogin já consumiu 1 das 5
        // tentativas/min por e-mail+IP; mais 4 falhas tomam 401 e a
        // seguinte, mesmo com a senha certa, toma 429 antes do hash.
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/login")
                            .contentType(MediaType.APPLICATION_JSON).content(wrong))
                    .andExpect(status().isUnauthorized());
        }
        String right = "{\"username\": \"rate-login\", \"password\": \""
                + PASSWORD + "\"}";
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON).content(right))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        // Senha acima do teto do BCrypt: 401 genérico, sem hash.
        String longPassword = "{\"username\": \"rate-login\", \"password\": \""
                + "A".repeat(100) + "\"}";
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON).content(longPassword))
                .andExpect(status().isUnauthorized());
    }
}
