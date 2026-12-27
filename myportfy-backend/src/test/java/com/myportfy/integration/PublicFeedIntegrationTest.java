package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Leitura de conteúdo (#598): lista, comentários, quem reagiu e
 * categorias exigem login; só o detalhe da publicação segue público.
 * Escrita sempre exigiu login.
 */
class PublicFeedIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult other;
    private String postId;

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
        postId = result.getResponse().getContentAsString();
        reactToPostViaBatch(other, postId, "\u2764\uFE0F").andExpect(status().isOk());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário público\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void anonimoSoLeDetalheEListasExigemLogin() throws Exception {
        // Listas e interações: 401 para o visitante.
        mockMvc.perform(get("/posts")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/" + postId + "/comments")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/posts/" + postId + "/reactions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/categories")).andExpect(status().isUnauthorized());
        // O detalhe segue público (link compartilhável).
        mockMvc.perform(get("/posts/" + postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactedByMe").value(false));
        // Logado, tudo volta com o conteúdo de antes.
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].publicId").value(postId))
                .andExpect(jsonPath("$.content[0].reactionCount").value(1))
                .andExpect(jsonPath("$.content[0].commentCount").value(1))
                .andExpect(jsonPath("$.content[0].reactedByMe").value(false))
                .andExpect(jsonPath("$.content[0].myReaction").doesNotExist());
        mockMvc.perform(get("/posts/" + postId + "/comments").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].content").value("Comentário público"))
                // #926: sem reactedByMe no comentario — o estado
                // de quem ve e o myReaction (nulo aqui).
                .andExpect(jsonPath("$.items[0].reactedByMe").doesNotExist())
                .andExpect(jsonPath("$.items[0].myReaction").value(org.hamcrest.Matchers.nullValue()));
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].user.username").value("outro94"));
        mockMvc.perform(get("/categories").cookie(author.cookie())).andExpect(status().isOk());
    }

    @Test
    void logadoVeReactedByMeCorretoETerceiroNaoHerda() throws Exception {
        // Quem reagiu vê a própria reação mesclada sobre a página base.
        mockMvc.perform(get("/posts").cookie(other.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactedByMe").value(true))
                .andExpect(jsonPath("$.content[0].myReaction").value("\u2764\uFE0F"));
        // Outro logado não herda a reação alheia; anônimo nem lê.
        mockMvc.perform(get("/posts").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].reactedByMe").value(false));
        mockMvc.perform(get("/posts")).andExpect(status().isUnauthorized());
    }

    @Test
    void escritaSemLoginContinuaBloqueada() throws Exception {
        mockMvc.perform(post("/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"x\",\"content\":\"y\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/posts/reactions/batch")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"target\":\"POST\",\"id\":\"" + postId
                                + "\",\"type\":\"LIKE\",\"at\":1}]}"))
                .andExpect(status().isUnauthorized());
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
