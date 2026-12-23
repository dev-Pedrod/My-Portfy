package com.myportfy.integration;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * #567: nenhum id sequencial de usuário sai da API — as respostas
 * expõem o publicId (UUID), o login o devolve no header
 * user_public_id e a rota de leitura resolve o UUID.
 */
class UserPublicIdIntegrationTest extends IntegrationTestSupport {

    private static final String UUID_REGEX =
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

    @Test
    void loginDevolvePublicIdNoHeaderEMeExpoeSoPublicId() throws Exception {
        registerUser("dono-public-id", "dono.public.id@test.dev");
        confirmAccount("dono-public-id");

        String body = "{\"username\": \"dono-public-id\", \"password\": \"%s\"}".formatted(PASSWORD);
        mockMvc.perform(post("/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(header().exists("user_public_id"))
                .andExpect(header().doesNotExist("user_id"));

        LoginResult login = login("dono-public-id");
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId", matchesPattern(UUID_REGEX)))
                .andExpect(jsonPath("$.id").doesNotExist());
    }

    @Test
    void leituraPorPublicIdEFeedSemIdNumericoDoAutor() throws Exception {
        LoginResult author = registerConfirmAndLogin("autor-public-id", "autor.public.id@test.dev");

        // A rota de leitura resolve o identificador público.
        mockMvc.perform(get("/users/" + author.userId()).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicId").value(author.userId()))
                .andExpect(jsonPath("$.id").doesNotExist());

        // Sugestões de menção: publicId, sem id numérico.
        mockMvc.perform(get("/users/suggestions").param("q", "autor").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].publicId", matchesPattern(UUID_REGEX)))
                .andExpect(jsonPath("$[0].id").doesNotExist());

        // Autor no feed: publicId, sem id numérico.
        String created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do autor\",\"content\":\"conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        mockMvc.perform(get("/posts/" + created).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.author.publicId").value(author.userId()))
                .andExpect(jsonPath("$.author.id").doesNotExist());
    }
}
