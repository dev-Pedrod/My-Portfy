package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Feed público: leitura sem login (lista, detalhe, comentários, quem
 * reagiu, categorias), escrita continua exigindo login.
 */
class PublicFeedIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult other;
    private long postId;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("autora94", "autora94@example.com");
        other = registerConfirmAndLogin("outro94", "outro94@example.com");
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post público\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        postId = Long.parseLong(result.getResponse().getContentAsString());
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário público\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void anonimoLeFeedDetalheComentariosReacoesECategorias() throws Exception {
        mockMvc.perform(get("/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(postId))
                .andExpect(jsonPath("$.content[0].reactionCount").value(1))
                .andExpect(jsonPath("$.content[0].commentCount").value(1))
                .andExpect(jsonPath("$.content[0].reactedByMe").value(false))
                .andExpect(jsonPath("$.content[0].myReactionType").doesNotExist());
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactedByMe").value(false));
        mockMvc.perform(get("/posts/" + postId + "/comments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].content").value("Comentário público"))
                .andExpect(jsonPath("$.items[0].reactedByMe").value(false));
        mockMvc.perform(get("/posts/" + postId + "/reactions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].user.username").value("outro94"));
        mockMvc.perform(get("/categories")).andExpect(status().isOk());
    }

    @Test
    void logadoVeReactedByMeCorretoEAnonimoNaoHerda() throws Exception {
        // Quem reagiu vê a própria reação mesclada sobre a página base.
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactedByMe").value(true))
                .andExpect(jsonPath("$.content[0].myReactionType").value("LIKE"));
        // Outro logado e anônimo não herdam a reação alheia.
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactedByMe").value(false));
        mockMvc.perform(get("/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactedByMe").value(false));
    }

    @Test
    void escritaSemLoginContinuaBloqueada() throws Exception {
        mockMvc.perform(post("/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"content\":\"y\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/posts/" + postId + "/reactions/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/posts/" + postId + "/reactions/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"oi\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/posts/" + postId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"content\":\"y\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/posts/" + postId)).andExpect(status().isUnauthorized());
        // "/posts/mine" não cai no matcher público de "/posts/{id}".
        mockMvc.perform(get("/posts/mine")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Nova\"}"))
                .andExpect(status().isUnauthorized());
    }
}
