package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/**
 * O e-mail não muda mais pela edição de perfil (#1057, que
 * substitui a régua da #997): o campo saiu do DTO do PUT
 * /users/me — um cliente antigo que ainda o envia tem o campo
 * ignorado e o e-mail gravado não muda (a troca é o fluxo
 * próprio com senha atual e link de posse). E editar o perfil
 * virou escrita: conta sem e-mail confirmado recebe 403
 * {@code EMAIL_NOT_CONFIRMED} como nas demais escritas.
 */
class ProfilePutEmailIgnoredIntegrationTest extends IntegrationTestSupport {

    private LoginResult confirmed;
    private LoginResult unconfirmed;

    @BeforeEach
    void setUp() throws Exception {
        saveUser("editora.confirmada", "confirmada@example.com", true);
        saveUser("editora.pendente", "pendente@example.com", false);
        confirmed = login("editora.confirmada");
        unconfirmed = login("editora.pendente");
    }

    private void saveUser(String username, String email, boolean emailEnabled) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(email);
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(emailEnabled);
        userRepository.saveAndFlush(user);
    }

    private ResultActions updateProfile(LoginResult login, String json) throws Exception {
        return mockMvc.perform(put("/users/me")
                .cookie(login.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void emailNoPayloadDoPutEhIgnoradoEoGravadoNaoMuda() throws Exception {
        updateProfile(confirmed, "{\"fullName\":\"Editora Confirmada\",\"email\":\"outro@example.com\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("confirmada@example.com"));

        mockMvc.perform(get("/users/me").cookie(confirmed.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("confirmada@example.com"))
                .andExpect(jsonPath("$.pendingEmail").doesNotExist());
    }

    @Test
    void editarPerfilSemConfirmacaoBarraComoEscrita() throws Exception {
        updateProfile(unconfirmed, "{\"fullName\":\"Editora Pendente\",\"biography\":\"Nova bio\"}")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
    }
}
