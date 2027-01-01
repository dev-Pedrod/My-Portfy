package com.myportfy.integration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Troca de e-mail pendente (#1057): nada muda até o fluxo
 * concluir — sem confirmação, o link vai ao e-mail NOVO e
 * troca+confirma de uma vez; com confirmação (Modelo B), o link
 * no e-mail ANTIGO libera e só então o link no NOVO confirma.
 * Senha atual obrigatória, e-mail novo em uso recusado, cancelar
 * limpa o pendente. Nos testes de integração o {@code EmailService}
 * é mock: os tokens dos links são semeados direto no repositório
 * e o envio é conferido por verificação do mock.
 */
class EmailChangeIntegrationTest extends IntegrationTestSupport {

    private String seedToken(User user, TokenPurpose purpose, LocalDateTime expiresAt) {
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(token, expiresAt, user, purpose));
        entityManager.flush();
        entityManager.clear();
        return token;
    }

    private ResultActions requestChange(LoginResult login, String newEmail, String password) throws Exception {
        return mockMvc.perform(post("/users/me/email-change")
                .cookie(login.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"newEmail\":\"" + newEmail + "\",\"currentPassword\":\"" + password + "\"}"));
    }

    @Test
    void semConfirmacaoTrocaConcluiPeloLinkDoNovoEmail() throws Exception {
        registerUser("trocaum", "trocaum@example.com");
        LoginResult login = login("trocaum");

        requestChange(login, "novo1@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingEmail").value("novo1@example.com"))
                .andExpect(jsonPath("$.step").value("AWAITING_CONFIRMATION"))
                .andExpect(jsonPath("$.destinationEmail").value("no***@example.com"));
        verify(emailService).sendEmailChangeConfirmation(any(User.class));
        verify(emailService, never()).sendEmailChangeRelease(any(User.class));

        // Nada mudou ainda: login e avisos seguem no e-mail atual.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("trocaum@example.com"))
                .andExpect(jsonPath("$.emailConfirmed").value(false))
                .andExpect(jsonPath("$.pendingEmail").value("novo1@example.com"))
                .andExpect(jsonPath("$.emailChangeStep").value("AWAITING_CONFIRMATION"));

        User user = userRepository.findByUsernameIgnoreCase("trocaum");
        String token = seedToken(
                user,
                TokenPurpose.EMAIL_CHANGE_CONFIRMATION,
                LocalDateTime.now().plusHours(1));
        mockMvc.perform(post("/users/email-change/confirm").param("token", token))
                .andExpect(status().isOk());

        // O clique no link do novo e-mail troca E confirma de uma vez.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("novo1@example.com"))
                .andExpect(jsonPath("$.emailConfirmed").value(true))
                .andExpect(jsonPath("$.pendingEmail").doesNotExist())
                .andExpect(jsonPath("$.emailChangeStep").doesNotExist());
    }

    @Test
    void comConfirmacaoExigeLiberacaoDoAntigoAntesDaConfirmacao() throws Exception {
        registerConfirmAndLogin("trocadois", "trocadois@example.com");
        LoginResult login = login("trocadois");

        requestChange(login, "novo2@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.step").value("AWAITING_RELEASE"))
                .andExpect(jsonPath("$.destinationEmail").value("tr***@example.com"));
        verify(emailService).sendEmailChangeRelease(any(User.class));
        verify(emailService, never()).sendEmailChangeConfirmation(any(User.class));

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailChangeStep").value("AWAITING_RELEASE"));

        // Confirmar sem liberar não anda: token desconhecido é
        // recusado (404, como no confirm-account) e o e-mail segue
        // o atual.
        mockMvc.perform(post("/users/email-change/confirm")
                        .param("token", UUID.randomUUID().toString()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("trocadois@example.com"));

        User user = userRepository.findByUsernameIgnoreCase("trocadois");
        String releaseToken = seedToken(
                user, TokenPurpose.EMAIL_CHANGE_RELEASE, LocalDateTime.now().plusHours(1));
        mockMvc.perform(post("/users/email-change/release").param("token", releaseToken))
                .andExpect(status().isOk());
        // Liberou: o link de confirmação parte para o e-mail novo.
        verify(emailService).sendEmailChangeConfirmation(any(User.class));
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("trocadois@example.com"))
                .andExpect(jsonPath("$.pendingEmail").value("novo2@example.com"));

        String confirmToken = seedToken(
                user,
                TokenPurpose.EMAIL_CHANGE_CONFIRMATION,
                LocalDateTime.now().plusHours(1));
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailChangeStep").value("AWAITING_CONFIRMATION"));
        mockMvc.perform(post("/users/email-change/confirm").param("token", confirmToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("novo2@example.com"))
                .andExpect(jsonPath("$.emailConfirmed").value(true))
                .andExpect(jsonPath("$.pendingEmail").doesNotExist());
    }

    @Test
    void senhaAtualErradaRecusaENadaFicaPendente() throws Exception {
        registerUser("trocatres", "trocatres@example.com");
        LoginResult login = login("trocatres");

        // #1072: senha atual errada é erro do formulário (422), nunca
        // 401 — 401 fora do login é lido pelo front como sessão
        // expirada e derrubava a sessão de quem só errou a senha.
        requestChange(login, "novo3@example.com", "senha-errada-123")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_CURRENT_PASSWORD"))
                .andExpect(jsonPath("$.message").value("A senha atual está incorreta."));
        verify(emailService, never()).sendEmailChangeConfirmation(any(User.class));

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingEmail").doesNotExist());
    }

    @Test
    void emailNovoEmUsoIgualAoAtualOuInvalidoRecusa() throws Exception {
        registerUser("donoemail", "ocupado@example.com");
        registerUser("trocaquatro", "trocaquatro@example.com");
        LoginResult login = login("trocaquatro");

        requestChange(login, "ocupado@example.com", PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"))
                .andExpect(jsonPath("$.message").value("Este e-mail já está em uso."));
        requestChange(login, "trocaquatro@example.com", PASSWORD)
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("EMAIL_SAME_AS_CURRENT"));
        requestChange(login, "email-invalido", PASSWORD)
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("EMAIL_INVALID"));
    }

    @Test
    void cancelarLimpaOPendenteEPodeRecomecar() throws Exception {
        registerUser("trocacinco", "trocacinco@example.com");
        LoginResult login = login("trocacinco");

        requestChange(login, "novo5@example.com", PASSWORD).andExpect(status().isOk());
        mockMvc.perform(post("/users/me/email-change/cancel").cookie(login.cookie()))
                .andExpect(status().isNoContent());
        // Cancelar de novo é idempotente.
        mockMvc.perform(post("/users/me/email-change/cancel").cookie(login.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("trocacinco@example.com"))
                .andExpect(jsonPath("$.pendingEmail").doesNotExist());

        requestChange(login, "outro5@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingEmail").value("outro5@example.com"));
    }

    @Test
    void tokenDeOutraFinalidadeOuExpiradoNaoConcluiATroca() throws Exception {
        registerUser("trocasseis", "trocasseis@example.com");
        LoginResult login = login("trocasseis");
        requestChange(login, "novo6@example.com", PASSWORD).andExpect(status().isOk());
        User user = userRepository.findByUsernameIgnoreCase("trocasseis");

        String wrongPurpose = seedToken(
                user, TokenPurpose.ACCOUNT_CONFIRMATION, LocalDateTime.now().plusHours(1));
        mockMvc.perform(post("/users/email-change/confirm").param("token", wrongPurpose))
                .andExpect(status().isBadRequest());
        String wrongPurposeRelease = seedToken(
                user,
                TokenPurpose.EMAIL_CHANGE_CONFIRMATION,
                LocalDateTime.now().plusHours(1));
        mockMvc.perform(post("/users/email-change/release").param("token", wrongPurposeRelease))
                .andExpect(status().isBadRequest());
        String expired = seedToken(
                user,
                TokenPurpose.EMAIL_CHANGE_CONFIRMATION,
                LocalDateTime.now().minusMinutes(1));
        mockMvc.perform(post("/users/email-change/confirm").param("token", expired))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("trocasseis@example.com"))
                .andExpect(jsonPath("$.pendingEmail").value("novo6@example.com"));
    }
}
