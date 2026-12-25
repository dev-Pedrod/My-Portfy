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

    // Regressão da #246 — coberto por este teste (auditoria #734).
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
                .andExpect(status().isNotFound());

        verify(emailService, never()).sendAccountConfirmation(any(User.class));
    }

    // #750: a superfície de leitura de e-mails saiu por completo —
    // e-mails não são persistidos, então nem ADMIN lê o que não existe.
    @Test
    void superficieDeLeituraDeEmailsNaoExisteMais() throws Exception {
        LoginResult login = registerConfirmAndLogin("email-list", "email-list@example.com");

        mockMvc.perform(get("/emails").cookie(login.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(get("/emails/1").cookie(login.cookie())).andExpect(status().isNotFound());
    }
}
