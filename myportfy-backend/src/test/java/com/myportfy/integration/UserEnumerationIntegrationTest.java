package com.myportfy.integration;

import com.myportfy.identity.domain.User;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Enumeração de contas: as rotas legadas de listagem geral e de busca
 * por e-mail não existem mais, e as buscas por prefixo de nome/username
 * são paginadas com teto de 20, só com o DTO público (sem e-mail/roles).
 */
class UserEnumerationIntegrationTest extends IntegrationTestSupport {

    private void seedUsers(int count) {
        for (int i = 0; i < count; i++) {
            User user = new User();
            user.setUsername("alvo%02d".formatted(i));
            user.setFullName("Alvo Numero " + i);
            user.setEmail("alvo%02d@example.com".formatted(i));
            user.setPassword("nao-usada");
            userRepository.save(user);
        }
        userRepository.flush();
    }

    @Test
    void listagemGeralEBuscaPorEmailForamRemovidas() throws Exception {
        seedUsers(1);
        LoginResult login = registerConfirmAndLogin("comum", "comum@example.com");

        // O path /users continua existindo para o POST de cadastro,
        // então a listagem removida responde 405, não 404.
        mockMvc.perform(get("/users").cookie(login.cookie()))
                .andExpect(status().isMethodNotAllowed());

        String body = mockMvc.perform(get("/users/by-email/alvo00@example.com")
                        .cookie(login.cookie()))
                .andExpect(status().isNotFound())
                .andReturn().getResponse().getContentAsString();
        // Nem a identidade do dono do e-mail vaza na resposta.
        assertThat(body).doesNotContain("Alvo Numero").doesNotContain("alvo00\"");
    }

    @Test
    void buscaPorUsernameTemTetoDe20ESemEmailDeTerceiros() throws Exception {
        seedUsers(25);
        LoginResult login = registerConfirmAndLogin("comum", "comum@example.com");

        mockMvc.perform(get("/users/by-username/alvo")
                        .param("size", "100").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.content[0].username").value("alvo00"))
                .andExpect(jsonPath("$.content[0].email").doesNotExist())
                .andExpect(jsonPath("$.content[0].roles").doesNotExist());

        // O restante só vem na página seguinte, também limitada.
        mockMvc.perform(get("/users/by-username/alvo")
                        .param("page", "1").param("size", "100").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(5));
    }

    @Test
    void buscaPorNomeTemTetoDe20ESemEmailDeTerceiros() throws Exception {
        seedUsers(25);
        LoginResult login = registerConfirmAndLogin("comum", "comum@example.com");

        mockMvc.perform(get("/users/by-name/Alvo")
                        .param("size", "100").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.content[0].email").doesNotExist())
                .andExpect(jsonPath("$.content[0].roles").doesNotExist());
    }
}
