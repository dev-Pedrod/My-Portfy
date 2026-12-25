package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.PurgeExpiredAccounts;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Reativacao e expurgo da conta excluida (#763): janela de 30 dias
 * para voltar pelo link do e-mail (token de 1h, uso unico, pedido
 * generico anti-enumeracao) e, depois dela, anonimizacao que libera
 * username e e-mail para um cadastro novo. O EmailService e mock
 * na base de integracao: o pedido se prova pela invocacao do envio
 * e o token do retorno e o que o remetente persistiria.
 */
class AccountReactivationIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ConfirmationTokenService tokenService;

    @Autowired
    private PurgeExpiredAccounts purge;

    @Autowired
    private JdbcTemplate jdbc;

    private void ageDisabledAt(String email, int days) {
        jdbc.update(
                "update _user set disabled_at = ? where lower(email) = lower(?)",
                LocalDateTime.now().minusDays(days),
                email);
    }

    private String issueReactivationToken(String email) {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(
                token, LocalDateTime.now().plusHours(1), email, TokenPurpose.ACCOUNT_REACTIVATION));
        return token;
    }

    @Test
    void voltarDentroDaJanelaReativaEFazLoginDeNovo() throws Exception {
        LoginResult login = registerConfirmAndLogin("volta-763", "volta-763@example.com");
        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());
        clearInvocations(emailService);

        // Pedido generico: 200 e o envio da reativacao e chamado.
        mockMvc.perform(post("/auth/reactivate").param("email", "volta-763@example.com"))
                .andExpect(status().isOk());
        verify(emailService).sendReactivation("volta-763@example.com", "volta-763");

        // O retorno com o token limpa o disabledAt e o login volta.
        String token = issueReactivationToken("volta-763@example.com");
        mockMvc.perform(get("/users/reactivate-user").param("token", token)).andExpect(status().isOk());
        mockMvc.perform(post("/login")
                        .contentType("application/json")
                        .content("{\"username\": \"volta-763\", \"password\": \"" + PASSWORD + "\"}"))
                .andExpect(status().isOk());

        // Uso unico: o mesmo token nao reativa de novo.
        mockMvc.perform(get("/users/reactivate-user").param("token", token)).andExpect(status().is4xxClientError());
    }

    @Test
    void pedidoNaoRevelaNadaEForaDaJanelaNaoEnvia() throws Exception {
        clearInvocations(emailService);

        // E-mail inexistente: 200 generico, nenhum envio.
        mockMvc.perform(post("/auth/reactivate").param("email", "ninguem-763@example.com"))
                .andExpect(status().isOk());

        // Conta ativa: 200 generico, nenhum envio.
        registerConfirmAndLogin("ativa-763", "ativa-763@example.com");
        mockMvc.perform(post("/auth/reactivate").param("email", "ativa-763@example.com"))
                .andExpect(status().isOk());

        // Conta excluida ha 31 dias: janela fechada, nenhum envio.
        LoginResult login = registerConfirmAndLogin("tarde-763", "tarde-763@example.com");
        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());
        ageDisabledAt("tarde-763@example.com", 31);
        mockMvc.perform(post("/auth/reactivate").param("email", "tarde-763@example.com"))
                .andExpect(status().isOk());

        // Sem o parâmetro email: a resposta genérica se mantém (nunca 500).
        mockMvc.perform(post("/auth/reactivate")).andExpect(status().isOk());

        verify(emailService, never()).sendReactivation(anyString(), anyString());
    }

    @Test
    void expurgoAnonimizaELiberaUsernameEEmail() throws Exception {
        LoginResult login = registerConfirmAndLogin("sai-763", "sai-763@example.com");
        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());
        ageDisabledAt("sai-763@example.com", 31);

        // A fixture nasce com genero declarado; o expurgo limpa ele tambem
        // (a spec promete anonimizar todos os campos — regressao da rodada 2).
        String genderBefore = jdbc.queryForObject(
                "select gender from _user where lower(email) = lower('sai-763@example.com')", String.class);
        assertThat(genderBefore).isEqualTo("FEMALE");

        assertThat(purge.purge()).isEqualTo(1);

        String username =
                jdbc.queryForObject("select username from _user where email like '%@excluido.invalid'", String.class);
        assertThat(username).startsWith("removido-");
        String genderAfter =
                jdbc.queryForObject("select gender from _user where email like '%@excluido.invalid'", String.class);
        assertThat(genderAfter).isNull();
        // Idempotente: a conta anonimizada nao volta aos candidatos.
        assertThat(purge.purge()).isZero();

        // Username e e-mail liberados: o cadastro novo usa os dois.
        registerUser("sai-763", "sai-763@example.com");
    }

    @Test
    void expurgoNaoTocaEmQuemAindaEstaNaJanela() throws Exception {
        LoginResult login = registerConfirmAndLogin("fica-763", "fica-763@example.com");
        mockMvc.perform(delete("/users/" + login.userId()).cookie(login.cookie()))
                .andExpect(status().isNoContent());
        ageDisabledAt("fica-763@example.com", 29);

        assertThat(purge.purge()).isZero();
        String username = jdbc.queryForObject(
                "select username from _user where lower(email) = lower('fica-763@example.com')", String.class);
        assertThat(username).isEqualTo("fica-763");
    }
}
