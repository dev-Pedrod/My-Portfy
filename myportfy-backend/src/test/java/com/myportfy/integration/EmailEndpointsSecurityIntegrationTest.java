package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import java.time.LocalDateTime;
import java.util.UUID;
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

    // #1225: GET com token de confirmação não muda estado (scanner
    // de e-mail e antivírus pré-abrem links); a mutação é o POST
    // explícito da página de confirmação, de uso único.
    @Test
    void getNaoConfirmaContaSoPostConfirma() throws Exception {
        registerUser("token-get", "token-get@example.com");
        User user = userRepository.findByUsernameIgnoreCase("token-get");
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));

        // Sem matcher público para o GET (só o POST é público), o
        // anônimo é barrado na segurança; o essencial é o estado
        // não mudar, conferido logo abaixo.
        mockMvc.perform(get("/users/confirm-account").param("token", token)).andExpect(status().isUnauthorized());
        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("token-get").getIsEmailEnabled())
                .isFalse();

        mockMvc.perform(post("/users/confirm-account").param("token", token)).andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();
        assertThat(userRepository.findByUsernameIgnoreCase("token-get").getIsEmailEnabled())
                .isTrue();

        // Uso único: o segundo POST com o mesmo token é recusado.
        mockMvc.perform(post("/users/confirm-account").param("token", token)).andExpect(status().isBadRequest());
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
