package com.myportfy.integration;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

/**
 * Regressão do bug relatado em 31/12/2026 (#1195): a busca não casava termo
 * sem acento com texto acentuado ("atualizacao" não encontrava o
 * post "Atualização..."). O casamento é sem acento nos dois
 * sentidos: termo sem acento acha texto com acento e termo com
 * acento acha texto sem acento, em postagem (título, conteúdo e
 * categoria), usuário (nome) e portfólio.
 */
class SearchAccentIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    private LoginResult viewer;

    @BeforeEach
    void setUp() throws Exception {
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Inovação")).getId();
        viewer = registerConfirmAndLogin("leitora", "leitora@example.com");

        registerWithFullName("zeprado", "jose@example.com", "José Álvares");
        confirmAccount("zeprado");
        LoginResult author = login("zeprado");

        publishPost(author, "Atualização semanal", "Resumo das melhorias", categoryId);
        publishPost(author, "Comunicado importante", "A manutenção será no coração do sistema", null);
        publishPost(author, "Guia de coracao aberto", "Texto simples de apoio", null);

        String portfolio =
                """
                {"displayName":"Portfólio do José","headline":"Inovação e design","bio":"Sobre mim",
                 "sections":[{"type":"PROJECTS","title":"Projetos em ação","text":"Trabalhos recentes","visible":true,
                   "items":[{"title":"Aplicativo","subtitle":"2026","description":"Soluções digitais"}]}]}
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolio))
                .andExpect(status().isOk());
    }

    @Test
    void termoSemAcentoEncontraPostComAcentoNoTituloENoConteudo() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "atualizacao")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Atualização semanal")));
        mockMvc.perform(get("/search")
                        .param("q", "manutencao")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Comunicado importante")));
        mockMvc.perform(get("/search")
                        .param("q", "coracao")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Comunicado importante")));
    }

    @Test
    void termoComAcentoEncontraPostSemAcentoEComAcento() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "coração")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Guia de coracao aberto")));
        mockMvc.perform(get("/search")
                        .param("q", "atualização")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Atualização semanal")));
    }

    @Test
    void termoSemAcentoEncontraPostPelaCategoriaAcentuada() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "inovacao")
                        .param("type", "posts")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[*].title", hasItem("Atualização semanal")));
    }

    // O username "zeprado" não contém os termos: quem casa é o
    // fullName "José Álvares", para o teste isolar o nome.
    @Test
    void termoSemEComAcentoEncontraUsuarioPeloNomeAcentuado() throws Exception {
        mockMvc.perform(get("/search").param("q", "jose").param("type", "users").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content[*].username", hasItem("zeprado")));
        mockMvc.perform(get("/search")
                        .param("q", "alvares")
                        .param("type", "users")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content[*].username", hasItem("zeprado")));
        mockMvc.perform(get("/search")
                        .param("q", "álvares")
                        .param("type", "users")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content[*].username", hasItem("zeprado")));
    }

    @Test
    void termoSemAcentoEncontraPortfolioAcentuado() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "portfolio")
                        .param("type", "portfolios")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.portfolios.content[*].displayName", hasItem("Portfólio do José")));
        mockMvc.perform(get("/search")
                        .param("q", "inovacao")
                        .param("type", "portfolios")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.portfolios.content[*].displayName", hasItem("Portfólio do José")));
        mockMvc.perform(get("/search")
                        .param("q", "acao")
                        .param("type", "portfolios")
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.portfolios.content[*].displayName", hasItem("Portfólio do José")));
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

    private void publishPost(LoginResult author, String title, String content, Long categoryId) throws Exception {
        String categories = categoryId == null ? "[]" : "[%d]".formatted(categoryId);
        String body = """
                {"title":"%s","content":"%s","categoriesId":%s}
                """
                .formatted(title, content, categories);
        mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }
}
