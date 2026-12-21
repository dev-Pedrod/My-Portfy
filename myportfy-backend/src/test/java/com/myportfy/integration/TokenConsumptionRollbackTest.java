package com.myportfy.integration;

import com.myportfy.identity.application.UserService;
import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Atomicidade de confirmação/reativação: se habilitar ou reativar o
 * usuário falhar depois do consumo do token, o consumo faz rollback e
 * o mesmo token continua utilizável. Fora de transação de teste de
 * propósito: com o @Transactional da base tudo cairia na mesma
 * transação e o rollback do service não seria observável no banco.
 */
class TokenConsumptionRollbackTest extends IntegrationTestSupport {

    @MockitoSpyBean
    private UserService userService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private User createUser(String username, boolean emailEnabled,
                            boolean disabled) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(emailEnabled);
        if (disabled) {
            user.setDisabledAt(LocalDateTime.now());
        }
        return userRepository.saveAndFlush(user);
    }

    private void cleanup(Long userId, String token) {
        jdbcTemplate.update(
                "delete from _confirmation_token where token = ?", token);
        jdbcTemplate.update(
                "delete from _user_roles where _user_id = ?", userId);
        jdbcTemplate.update("delete from _user where id = ?", userId);
    }

    private LocalDateTime confirmedAt(String token) {
        return confirmationTokenRepository.findByToken(token)
                .orElseThrow().getConfirmedAt();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void falhaAoHabilitarFazRollbackDoConsumoDoTokenDeConfirmacao()
            throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User user = createUser("rollback-confirm-" + suffix, false, false);
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(20), user,
                TokenPurpose.ACCOUNT_CONFIRMATION));
        try {
            doThrow(new IllegalStateException("falha simulada ao habilitar"))
                    .when(userService).enableUser(anyLong());
            mockMvc.perform(get("/users/confirm-account")
                            .param("token", token))
                    .andExpect(status().is5xxServerError());

            assertThat(confirmedAt(token)).isNull();
            assertThat(userRepository.findById(user.getId()).orElseThrow()
                    .getIsEmailEnabled()).isFalse();

            // Sem a falha, o mesmo token confirma a conta.
            Mockito.reset(userService);
            mockMvc.perform(get("/users/confirm-account")
                            .param("token", token))
                    .andExpect(status().isOk());
            assertThat(confirmedAt(token)).isNotNull();
            assertThat(userRepository.findById(user.getId()).orElseThrow()
                    .getIsEmailEnabled()).isTrue();
        } finally {
            Mockito.reset(userService);
            cleanup(user.getId(), token);
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void falhaAoReativarFazRollbackDoConsumoDoTokenDeReativacao()
            throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User user = createUser("rollback-reactivate-" + suffix, true, true);
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(30), user.getEmail(),
                TokenPurpose.ACCOUNT_REACTIVATION));
        try {
            doThrow(new IllegalStateException("falha simulada ao reativar"))
                    .when(userService).reactivateUser(anyString());
            mockMvc.perform(get("/users/reactivate-user")
                            .param("token", token))
                    .andExpect(status().is5xxServerError());

            assertThat(confirmedAt(token)).isNull();

            // Sem a falha, o mesmo token é aceito e consumido.
            Mockito.reset(userService);
            mockMvc.perform(get("/users/reactivate-user")
                            .param("token", token))
                    .andExpect(status().isOk());
            assertThat(confirmedAt(token)).isNotNull();
        } finally {
            Mockito.reset(userService);
            cleanup(user.getId(), token);
        }
    }
}
