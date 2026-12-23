package com.myportfy.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import org.junit.jupiter.api.Test;

/**
 * Envio de e-mail nunca é GET: mutação em GET autenticado era
 * acionável por navegação cross-site (SameSite=Lax) e, sem teto,
 * esgotava a cota diária global do provedor.
 */
class EmailEndpointsSecurityIntegrationTest extends IntegrationTestSupport {

    @Test
    void getDeEnvioDeEmailNaoExisteMais() throws Exception {
        LoginResult login = registerConfirmAndLogin("email-get", "email-get@example.com");
        clearInvocations(emailService);

        // Confirmação de conta é POST /auth/resend-confirmation.
        mockMvc.perform(get("/emails/send-account-confirmation").cookie(login.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/emails/send-password-change").cookie(login.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/emails/send-reactivate-user")
                        .cookie(login.cookie())
                        .param("email", "email-get@example.com"))
                .andExpect(status().isMethodNotAllowed());

        verify(emailService, never()).sendAccountConfirmation(any(User.class));
        verify(emailService, never()).sendEmailReactivateUser(any());
    }
}
