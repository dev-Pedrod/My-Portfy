package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Regressão da #1119: o token de e-mail (confirmação, reset,
 * reativação e troca de e-mail) é persistido somente como hash
 * SHA-256, como o refresh token. O valor cru só existe no link
 * enviado; a busca o hasheia e compara hashes, então o hash
 * gravado não serve como token e um vazamento do banco não
 * entrega link utilizável.
 */
class ConfirmationTokenHashingIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ConfirmationTokenService tokenService;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void hashOfSegueOVetorConhecidoDoSha256() {
        // Vetor público do SHA-256 de "abc".
        assertThat(ConfirmationToken.hashOf("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    @Test
    void tokenEmitidoPersisteSoOHashSha256() throws Exception {
        registerUser("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        String raw = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(
                raw, LocalDateTime.now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));

        ConfirmationToken persisted = confirmationTokenRepository
                .findByTokenHash(ConfirmationToken.hashOf(raw))
                .orElseThrow();
        assertThat(persisted.getTokenHash()).isEqualTo(ConfirmationToken.hashOf(raw));
        assertThat(persisted.getTokenHash()).isNotEqualTo(raw);
        assertThat(persisted.getTokenHash()).hasSize(64);
        // O valor cru não é o que está gravado: buscá-lo como hash não acha nada.
        assertThat(confirmationTokenRepository.findByTokenHash(raw)).isEmpty();
        String stored = jdbc.queryForObject(
                "select token_hash from _confirmation_token where id = ?", String.class, persisted.getId());
        assertThat(stored).isEqualTo(ConfirmationToken.hashOf(raw));
    }

    @Test
    void buscaPeloTokenApresentadoEncontraETokenErradoFalha() throws Exception {
        registerUser("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        String raw = UUID.randomUUID().toString();
        tokenService.create(
                new ConfirmationToken(raw, LocalDateTime.now().plusMinutes(10), user, TokenPurpose.PASSWORD_RESET));

        assertThat(tokenService.findByToken(raw).getTokenHash()).isEqualTo(ConfirmationToken.hashOf(raw));
        assertThatThrownBy(() -> tokenService.findByToken(UUID.randomUUID().toString()))
                .isInstanceOf(ObjectNotFoundException.class);
        // Nem o próprio hash gravado serve como token apresentado.
        assertThatThrownBy(() -> tokenService.findByToken(ConfirmationToken.hashOf(raw)))
                .isInstanceOf(ObjectNotFoundException.class);
    }

    @Test
    void linkDeConfirmacaoComTokenCruFuncionaEComHashRetorna404() throws Exception {
        registerUser("maria", "maria@example.com");
        User user = userRepository.findByUsernameIgnoreCase("maria");
        String raw = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                raw, LocalDateTime.now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));

        mockMvc.perform(post("/users/confirm-account").param("token", ConfirmationToken.hashOf(raw)))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/users/confirm-account")
                        .param("token", UUID.randomUUID().toString()))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/users/confirm-account").param("token", raw)).andExpect(status().isOk());
    }
}
