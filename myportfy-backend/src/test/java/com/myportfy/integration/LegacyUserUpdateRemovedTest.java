package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class LegacyUserUpdateRemovedTest extends IntegrationTestSupport {

    @Test
    void putUsersIdNaoTrocaEmail() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");
        LoginResult login = login("maria");

        // Troca de e-mail/username não existe sem senha atual e
        // confirmação: a rota legada foi aposentada. O path
        // /users/{id} continua existindo para leitura/remoção,
        // então o PUT aposentado responde 405, não 404.
        mockMvc.perform(put("/users/" + login.userId())
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"maria\",\"fullName\":\"Maria Silva\","
                                + "\"email\":\"atacante@example.com\"}"))
                .andExpect(status().isMethodNotAllowed());
        assertEquals(
                "maria@example.com",
                userRepository.findByUsernameIgnoreCase("maria").getEmail());
    }
}
