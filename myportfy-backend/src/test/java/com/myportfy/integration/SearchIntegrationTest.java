package com.myportfy.integration;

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

class SearchIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    private LoginResult login;

    @BeforeEach
    void setUp() throws Exception {
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();
        login = registerConfirmAndLogin("buscadora", "buscadora@example.com");
        registerConfirmAndLogin("reactdev", "reactdev@example.com");

        String post =
                """
                {"title":"Guia de React","content":"Hooks na pratica",
                 "categoriesId":[%d]}
                """
                        .formatted(categoryId);
        mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(post))
                .andExpect(status().isCreated());

        String portfolio =
                """
                {"displayName":"Buscadora Dev","headline":"Especialista React","bio":"Crio interfaces",
                 "sections":[{"type":"PROJECTS","title":"Projetos","text":"Trabalhos","visible":true,
                   "items":[{"title":"Dashboard React","subtitle":"2026","description":"Painel"}]}]}
                """;
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolio))
                .andExpect(status().isOk());
    }

    @Test
    void buscaEncontraUsuarioPostEPortfolio() throws Exception {
        mockMvc.perform(get("/search").param("q", "react").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content[0].username").value("reactdev"))
                .andExpect(jsonPath("$.posts.content[0].title").value("Guia de React"))
                .andExpect(jsonPath("$.posts.content[0].content").value("Hooks na pratica"))
                .andExpect(jsonPath("$.posts.content[0].description").doesNotExist())
                .andExpect(jsonPath("$.posts.content[0].categories[0].name").value("Tecnologia"))
                .andExpect(jsonPath("$.portfolios.content[0].username").value("buscadora"))
                .andExpect(jsonPath("$.portfolios.content[0].headline").value("Especialista React"));
    }

    // #1141: a postagem da busca é o PostResponse do feed (a tela
    // monta o mesmo componente): autor aninhado, estado de reação
    // e de favorito de quem busca, galeria e contadores — e os
    // campos achatados do DTO antigo não existem mais.
    @Test
    void postDaBuscaTemAMesmaFormaDoFeed() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "react")
                        .param("type", "posts")
                        .cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content[0].author.username").value("buscadora"))
                .andExpect(jsonPath("$.posts.content[0].author.publicId").exists())
                .andExpect(jsonPath("$.posts.content[0].createdAt").exists())
                .andExpect(jsonPath("$.posts.content[0].images").isArray())
                .andExpect(jsonPath("$.posts.content[0].reactionSummary").isArray())
                .andExpect(jsonPath("$.posts.content[0].reactedByMe").value(false))
                .andExpect(jsonPath("$.posts.content[0].favoritedByMe").value(false))
                .andExpect(jsonPath("$.posts.content[0].hidden").value(false))
                .andExpect(jsonPath("$.posts.content[0].authorUsername").doesNotExist())
                .andExpect(jsonPath("$.posts.content[0].authorFullName").doesNotExist())
                .andExpect(
                        jsonPath("$.posts.content[0].authorProfilePictureURL").doesNotExist());
    }

    @Test
    void buscaPorTipoEPaginacao() throws Exception {
        mockMvc.perform(get("/search")
                        .param("q", "react")
                        .param("type", "posts")
                        .param("page", "0")
                        .param("size", "1")
                        .cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content.length()").value(1))
                .andExpect(jsonPath("$.users.content.length()").value(0));
    }

    @Test
    void termoCurtoRetornaVazioESemLoginNaoBusca() throws Exception {
        mockMvc.perform(get("/search").param("q", "r").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.content.length()").value(0));
        mockMvc.perform(get("/search").param("q", "react")).andExpect(status().isUnauthorized());
    }

    // #839: o mínimo subiu para 3 caracteres — "re" é prefixo de
    // reactdev/Guia de React e casaria se a query executasse; com 1–2
    // caracteres a resposta é vazia nas três seções, sem varrer o banco.
    @Test
    void termoDeDoisCaracteresRetornaVazioNasTresSecoes() throws Exception {
        mockMvc.perform(get("/search").param("q", "re").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.users.content.length()").value(0))
                .andExpect(jsonPath("$.posts.content.length()").value(0))
                .andExpect(jsonPath("$.portfolios.content.length()").value(0));
    }
}
