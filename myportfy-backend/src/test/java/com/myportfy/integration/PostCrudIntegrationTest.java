package com.myportfy.integration;

import com.myportfy.domain.Category;
import com.myportfy.repositories.CategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PostCrudIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    private Long categoryId;
    private LoginResult author;
    private LoginResult otherUser;

    @BeforeEach
    void setUp() throws Exception {
        categoryId = categoryRepository.saveAndFlush(new Category("Geral")).getId();
        author = registerConfirmAndLogin("autora", "autora@example.com");
        otherUser = registerConfirmAndLogin("outro", "outro@example.com");
    }

    private long createPost(LoginResult login) throws Exception {
        String body = """
                {
                  "title": "Meu post",
                  "content": "Conteudo do post",
                  "description": "Descricao",
                  "categoriesId": [%d]
                }
                """.formatted(categoryId);
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isNotBlank();
        return Long.parseLong(location.substring(location.lastIndexOf('/') + 1));
    }

    @Test
    void autorCriaLeAtualizaEDeletaPost() throws Exception {
        long postId = createPost(author);

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Meu post"))
                .andExpect(jsonPath("$.content").value("Conteudo do post"));

        String update = """
                {
                  "title": "Titulo atualizado",
                  "content": "Conteudo atualizado",
                  "description": "Descricao",
                  "categoriesId": [%d]
                }
                """.formatted(categoryId);
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(update))
                .andExpect(status().isOk());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Titulo atualizado"));

        mockMvc.perform(delete("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void outroUsuarioNaoEditaNemDeletaPostAlheio() throws Exception {
        long postId = createPost(author);

        String update = """
                {
                  "title": "Invasao",
                  "content": "Conteudo invadido",
                  "description": "Descricao",
                  "categoriesId": [%d]
                }
                """.formatted(categoryId);
        mockMvc.perform(put("/posts/" + postId)
                        .cookie(otherUser.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(update))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/posts/" + postId).cookie(otherUser.cookie()))
                .andExpect(status().isForbidden());

        // O post continua intacto para o autor.
        mockMvc.perform(get("/posts/" + postId).cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Meu post"));
    }

    @Test
    void criarPostSemTokenEhNegado() throws Exception {
        mockMvc.perform(post("/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"x\", \"content\": \"y\"}"))
                .andExpect(status().isForbidden());
    }
}
