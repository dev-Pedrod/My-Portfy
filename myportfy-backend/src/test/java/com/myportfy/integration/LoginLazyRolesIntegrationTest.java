package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.infrastructure.RefreshTokenRepository;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Regressao do login 500 pos-OSIV: GET /users/{id} serializava a
 * entidade User e roles LAZY estourava sem sessao. Fora de transacao
 * de proposito: o @Transactional da base manteria a sessao aberta e
 * mascararia o bug, como mascarou antes.
 */
class LoginLazyRolesIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    private User createConfirmedUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        return userRepository.saveAndFlush(user);
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void loginSeguidoDeUsersIdEMeNaoEstouraLazyRoles() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User own = createConfirmedUser("lazy-" + suffix);
        User other = createConfirmedUser("lazy-other-" + suffix);
        // Regressão da #163 (auditoria #734): o outro usuário TEM
        // nascimento gravado; a leitura pública não pode expô-lo
        // (nem e-mail/roles, já afirmados abaixo). Gênero é público
        // de propósito: o front o usa no avatar padrão de quem não
        // tem foto (ver UserResponse).
        other.setBirthDate(LocalDate.of(1990, 5, 20));
        other.setGender(Gender.FEMALE);
        userRepository.saveAndFlush(other);
        try {
            LoginResult login = login(own.getUsername());

            MvcResult byId = mockMvc.perform(get("/users/" + login.userId()).cookie(login.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.username").value(own.getUsername()))
                    .andExpect(jsonPath("$.email").value(own.getEmail()))
                    .andExpect(jsonPath("$.emailConfirmed").value(true))
                    .andExpect(jsonPath("$.roles").doesNotExist())
                    .andExpect(jsonPath("$.password").doesNotExist())
                    .andReturn();
            assertThat(byId.getResponse().getContentAsString()).doesNotContain("LazyInitializationException");

            mockMvc.perform(get("/users/me").cookie(login.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.username").value(own.getUsername()));

            // Outro usuario: so DTO publico, sem e-mail nem roles.
            mockMvc.perform(get("/users/" + other.getPublicId()).cookie(login.cookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.username").value(other.getUsername()))
                    .andExpect(jsonPath("$.email").doesNotExist())
                    .andExpect(jsonPath("$.birthDate").doesNotExist())
                    .andExpect(jsonPath("$.roles").doesNotExist());
        } finally {
            refreshTokenRepository.findAll().stream()
                    .filter(t -> t.getUser().getId().equals(own.getId()))
                    .forEach(refreshTokenRepository::delete);
            userRepository.deleteById(own.getId());
            userRepository.deleteById(other.getId());
        }
    }
}
