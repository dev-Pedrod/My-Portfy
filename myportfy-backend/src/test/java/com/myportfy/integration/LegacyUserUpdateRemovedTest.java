package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class LegacyUserUpdateRemovedTest extends IntegrationTestSupport {

    // Regressão da #160 — coberto por este teste (auditoria #734).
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

    // Regressão da #176 (auditoria #734): a atualização legada mirava
    // o registro errado e tratava o próprio username como duplicado;
    // aposentada a rota, a tentativa contra o id de outro usuário é
    // recusada e nenhum dos dois registros muda.
    @Test
    void putUsersIdDeOutroUsuarioNaoAlteraNinguem() throws Exception {
        registerUser("maria", "maria@example.com");
        confirmAccount("maria");
        LoginResult login = login("maria");
        registerUser("joao", "joao@example.com");
        confirmAccount("joao");
        long joaoId = userRepository.findByUsernameIgnoreCase("joao").getId();

        mockMvc.perform(put("/users/" + joaoId)
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"invadido\",\"fullName\":\"Invasor\","
                                + "\"email\":\"invasor@example.com\"}"))
                .andExpect(status().isMethodNotAllowed());

        assertEquals(
                "joao@example.com",
                userRepository.findByUsernameIgnoreCase("joao").getEmail());
        assertEquals(
                "maria@example.com",
                userRepository.findByUsernameIgnoreCase("maria").getEmail());
        assertEquals("maria", userRepository.findByUsernameIgnoreCase("maria").getUsername());
    }
}
