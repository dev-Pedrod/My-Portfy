package com.myportfy.integration;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Regressão da #1200: a mesma doença da #1195 (busca global) existia
 * na busca do feed e nas sugestões de @menção, que casavam
 * {@code lower} sem dobra de acentos. As duas superfícies casam sem
 * acento nos dois sentidos: termo sem acento acha texto com acento
 * e termo com acento acha texto sem acento.
 */
class FeedMentionAccentIntegrationTest extends IntegrationTestSupport {

    private LoginResult viewer;

    @BeforeEach
    void setUp() throws Exception {
        viewer = registerConfirmAndLogin("leitora", "leitora@example.com");

        registerWithFullName("zeprado", "zeprado@example.com", "José Álvares");
        confirmAccount("zeprado");
        LoginResult author = login("zeprado");

        registerWithFullName("josesilva", "josesilva@example.com", "Jose Silva");
        confirmAccount("josesilva");

        publishPost(author, "Atualização semanal", "Resumo das melhorias");
        publishPost(author, "Guia de coracao aberto", "Texto simples de apoio");
        publishPost(author, "Comunicado importante", "A manutenção será no coração do sistema");
    }

    @Test
    void feedSemAcentoEncontraPostComAcentoNoTituloENoConteudo() throws Exception {
        mockMvc.perform(get("/posts").param("search", "atualizacao").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", hasItem("Atualização semanal")));

        mockMvc.perform(get("/posts").param("search", "coracao").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", hasItem("Comunicado importante")));
    }

    @Test
    void feedComAcentoEncontraPostSemAcento() throws Exception {
        mockMvc.perform(get("/posts").param("search", "coração").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", hasItem("Guia de coracao aberto")));
    }

    @Test
    void sugestoesSemAcentoEncontramNomeComAcento() throws Exception {
        mockMvc.perform(get("/users/suggestions").param("q", "jose").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", hasItem("zeprado")));
    }

    @Test
    void sugestoesComAcentoEncontramNomeSemAcento() throws Exception {
        mockMvc.perform(get("/users/suggestions").param("q", "josé").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", hasItem("josesilva")));
    }

    private void registerWithFullName(String username, String email, String fullName) throws Exception {
        String body =
                """
                {
                  "email": "%s",
                  "fullName": "%s",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "MALE"
                }
                """
                        .formatted(email, fullName, username, PASSWORD, PASSWORD);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    private void publishPost(LoginResult author, String title, String content) throws Exception {
        String body = """
                {"title":"%s","content":"%s","categoriesId":[]}
                """
                .formatted(title, content);
        mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }
}
