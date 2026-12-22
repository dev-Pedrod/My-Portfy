package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.identity.domain.User;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class TokenPurposeTest extends IntegrationTestSupport {

    private String token(String username, TokenPurpose purpose) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        String value = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(
                new ConfirmationToken(value, LocalDateTime.now().plusMinutes(10), user, purpose));
        return value;
    }

    @Test
    void tokenDeConfirmacaoNaoServeNoResetEResetValidoFuncionaUmaVez() throws Exception {
        registerUser("maria", "maria@example.com");
        String confirmation = token("maria", TokenPurpose.ACCOUNT_CONFIRMATION);
        String body = "{\"password\":\"NovaSenha123\"," + "\"confirmPassword\":\"NovaSenha123\"}";

        mockMvc.perform(put("/users/reset-password")
                        .param("token", confirmation)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is4xxClientError());

        String reset = token("maria", TokenPurpose.PASSWORD_RESET);
        String otherReset = token("maria", TokenPurpose.PASSWORD_RESET);
        mockMvc.perform(put("/users/reset-password")
                        .param("token", reset)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
        // Reuso e outro token pendente do mesmo usuário: recusados.
        mockMvc.perform(put("/users/reset-password")
                        .param("token", reset)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is4xxClientError());
        mockMvc.perform(put("/users/reset-password")
                        .param("token", otherReset)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is4xxClientError());
        // E o token de confirmação continua valendo no fluxo dele.
        mockMvc.perform(get("/users/confirm-account").param("token", confirmation))
                .andExpect(status().isOk());
    }
}
