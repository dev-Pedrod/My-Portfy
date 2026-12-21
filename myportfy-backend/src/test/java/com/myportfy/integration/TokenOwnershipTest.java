package com.myportfy.integration;

import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Titularidade do token de troca de senha: token PASSWORD_UPDATE de
 * outra conta, mesmo válido, é recusado sem ser consumido e continua
 * valendo para o dono.
 */
class TokenOwnershipTest extends IntegrationTestSupport {

    @Test
    void tokenDeTrocaDeSenhaDeOutroUsuarioERecusadoSemConsumir()
            throws Exception {
        LoginResult owner = registerConfirmAndLogin(
                "dona-token", "dona-token@example.com");
        LoginResult other = registerConfirmAndLogin(
                "outro-token", "outro-token@example.com");

        User ownerUser = userRepository.findByUsernameIgnoreCase("dona-token");
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(10), ownerUser,
                TokenPurpose.PASSWORD_UPDATE));
        String body = "{\"password\":\"NovaSenha123\","
                + "\"confirmPassword\":\"NovaSenha123\"}";

        // Autenticado como outra conta: recusado com o erro genérico.
        mockMvc.perform(put("/users/update-password")
                        .param("token", token)
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());

        entityManager.flush();
        entityManager.clear();
        assertThat(confirmationTokenRepository.findByToken(token)
                .orElseThrow().getConfirmedAt()).isNull();

        // O mesmo token continua válido para o dono.
        mockMvc.perform(put("/users/update-password")
                        .param("token", token)
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
    }
}
