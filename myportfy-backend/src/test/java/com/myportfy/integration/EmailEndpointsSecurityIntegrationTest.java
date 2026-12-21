package com.myportfy.integration;

import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;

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
 * Envio de e-mail nunca é GET: mutação em GET autenticado era
 * acionável por navegação cross-site (SameSite=Lax) e, sem teto,
 * esgotava a cota diária global do provedor.
 */
class EmailEndpointsSecurityIntegrationTest extends IntegrationTestSupport {

    @Test
    void getDeEnvioDeEmailNaoExisteMais() throws Exception {
        LoginResult login = registerConfirmAndLogin(
                "email-get", "email-get@example.com");
        clearInvocations(emailService);

        // Confirmação de conta é POST /auth/resend-confirmation.
        mockMvc.perform(get("/emails/send-account-confirmation")
                        .cookie(login.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/emails/send-password-change")
                        .cookie(login.cookie()))
                .andExpect(status().isMethodNotAllowed());
        mockMvc.perform(get("/emails/send-reactivate-user")
                        .cookie(login.cookie())
                        .param("email", "email-get@example.com"))
                .andExpect(status().isMethodNotAllowed());

        verify(emailService, never()).sendAccountConfirmation(any(User.class));
        verify(emailService, never()).sendPasswordUpdateConfirmation(any(User.class));
        verify(emailService, never()).sendEmailReactivateUser(any());
    }

    @Test
    void postPasswordChangeTemTetoDeTresPorHora() throws Exception {
        LoginResult login = registerConfirmAndLogin(
                "email-pwd", "email-pwd@example.com");
        clearInvocations(emailService);

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/emails/send-password-change")
                            .cookie(login.cookie()))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(post("/emails/send-password-change")
                        .cookie(login.cookie()))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        verify(emailService, times(3)).sendPasswordUpdateConfirmation(any(User.class));
    }

    @Test
    void postPasswordChangeExigeEmailConfirmado() throws Exception {
        registerUser("email-unconfirmed", "email-unconfirmed@example.com");
        LoginResult login = login("email-unconfirmed");
        clearInvocations(emailService);

        mockMvc.perform(post("/emails/send-password-change")
                        .cookie(login.cookie()))
                .andExpect(status().isForbidden());
        verify(emailService, never()).sendPasswordUpdateConfirmation(any(User.class));
    }
}
