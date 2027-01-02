package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;

class TokenPurposeTest extends IntegrationTestSupport {

    private String token(String username, TokenPurpose purpose) {
        User user = userRepository.findByUsernameIgnoreCase(username);
        String value = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(
                new ConfirmationToken(value, LocalDateTime.now().plusMinutes(10), user, purpose));
        return value;
    }

    // Regressão da #174 — coberto por este teste (auditoria #734).
    @Test
    void tokenDeConfirmacaoNaoServeNoResetEResetValidoFuncionaUmaVez() throws Exception {
        registerUser("maria", "maria@example.com");
        String confirmation = token("maria", TokenPurpose.ACCOUNT_CONFIRMATION);
        String body = "{\"password\":\"NovaSenha@123\"," + "\"confirmPassword\":\"NovaSenha@123\"}";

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
        mockMvc.perform(post("/users/confirm-account").param("token", confirmation))
                .andExpect(status().isOk());
    }

    // Regressão da #252 (auditoria #734): os fluxos de troca de senha
    // por token e de reativação por e-mail foram removidos (#496/#497);
    // token com essas finalidades legadas não vale em fluxo nenhum e
    // a tentativa não o consome.
    @Test
    void tokenLegadoNaoValeEmFluxoNenhumENaoEConsumido() throws Exception {
        registerUser("maria", "maria@example.com");
        String body = "{\"password\":\"NovaSenha@123\"," + "\"confirmPassword\":\"NovaSenha@123\"}";
        for (TokenPurpose legacy :
                new TokenPurpose[] {TokenPurpose.PASSWORD_UPDATE, TokenPurpose.ACCOUNT_REACTIVATION}) {
            String value = token("maria", legacy);
            mockMvc.perform(put("/users/reset-password")
                            .param("token", value)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().is4xxClientError());
            mockMvc.perform(post("/users/confirm-account").param("token", value))
                    .andExpect(status().is4xxClientError());
            assertThat(confirmationTokenRepository
                            .findByTokenHash(ConfirmationToken.hashOf(value))
                            .orElseThrow()
                            .getConfirmedAt())
                    .isNull();
        }
    }

    // Regressão da #161 (auditoria #734): o valor bruto do token não
    // pode aparecer em log durante a validação/consumo.
    @Test
    void valorBrutoDoTokenNaoApareceNoLog() throws Exception {
        registerUser("maria", "maria@example.com");
        String reset = token("maria", TokenPurpose.PASSWORD_RESET);
        String confirmation = token("maria", TokenPurpose.ACCOUNT_CONFIRMATION);
        Logger root = (Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        root.addAppender(appender);
        try {
            String body = "{\"password\":\"NovaSenha@123\"," + "\"confirmPassword\":\"NovaSenha@123\"}";
            mockMvc.perform(put("/users/reset-password")
                            .param("token", reset)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isOk());
            mockMvc.perform(post("/users/confirm-account").param("token", confirmation))
                    .andExpect(status().isOk());
        } finally {
            root.detachAppender(appender);
        }
        assertThat(appender.list).allSatisfy(event -> assertThat(event.getFormattedMessage())
                .doesNotContain(reset)
                .doesNotContain(confirmation));
    }
}
