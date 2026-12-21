package com.myportfy.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Favoritar/salvos (#263): privado, idempotente, ordenado pela data
 * do favorito, sem notificar o autor e sem contador público.
 */
class FavoriteIntegrationTest extends IntegrationTestSupport {

    private LoginResult ana;
    private LoginResult bruno;
    private long anaPostId;
    private long brunoPostId;

    @BeforeEach
    void setUp() throws Exception {
        ana = registerConfirmAndLogin("favana", "favana@example.com");
        bruno = registerConfirmAndLogin("favbruno", "favbruno@example.com");
        anaPostId = createPost(ana, "Post da Ana favorito");
        brunoPostId = createPost(bruno, "Post do Bruno favorito");
    }

    private long createPost(LoginResult author, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts").cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title
                                + "\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated()).andReturn();
        return Long.parseLong(result.getResponse().getContentAsString());
    }

    @Test
    void favoritarPersisteIdempotenteEPrivado() throws Exception {
        mockMvc.perform(put("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.favoritedByMe").value(true));
        // Repetir não duplica.
        mockMvc.perform(put("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk());

        // Feed e detalhe de quem salvou trazem favoritedByMe; o autor
        // e o anônimo não veem nada (sem contador público).
        mockMvc.perform(get("/posts/" + brunoPostId).cookie(ana.cookie()))
                .andExpect(jsonPath("$.favoritedByMe").value(true));
        mockMvc.perform(get("/posts/" + brunoPostId).cookie(bruno.cookie()))
                .andExpect(jsonPath("$.favoritedByMe").value(false))
                .andExpect(content().string(not(containsString("favoriteCount"))));
        mockMvc.perform(get("/posts").cookie(ana.cookie()))
                .andExpect(content().string(containsString("\"favoritedByMe\":true")));

        // Salvos só de quem salvou; autor não é notificado.
        mockMvc.perform(get("/posts/favorites").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].title")
                        .value("Post do Bruno favorito"))
                .andExpect(jsonPath("$.items[0].favoritedByMe").value(true));
        mockMvc.perform(get("/posts/favorites").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/notifications/unread-count")
                        .cookie(bruno.cookie()))
                .andExpect(jsonPath("$.unread").value(0));
        mockMvc.perform(get("/posts/favorites"))
                .andExpect(status().isUnauthorized());

        // Desfavoritar idempotente some da lista e do detalhe.
        mockMvc.perform(delete("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.favoritedByMe").value(false));
        mockMvc.perform(delete("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/posts/favorites").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/posts/" + brunoPostId).cookie(ana.cookie()))
                .andExpect(jsonPath("$.favoritedByMe").value(false));
    }

    @Test
    void salvosOrdenamPelaDataDoFavoritoEPaginam() throws Exception {
        long extraId = createPost(bruno, "Post extra favorito");
        mockMvc.perform(put("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + extraId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + anaPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isOk());

        MvcResult first = mockMvc.perform(get("/posts/favorites")
                        .param("size", "2").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].title")
                        .value("Post da Ana favorito"))
                .andExpect(jsonPath("$.items[1].title")
                        .value("Post extra favorito"))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(
                first.getResponse().getContentAsString(), "$.nextCursor");
        mockMvc.perform(get("/posts/favorites").param("size", "2")
                        .param("cursor", cursor).cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].title")
                        .value("Post do Bruno favorito"))
                .andExpect(jsonPath("$.nextCursor").value(
                        org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void favoritarPostInexistenteOuBloqueadoRetorna404() throws Exception {
        mockMvc.perform(put("/posts/999999/favorite").cookie(ana.cookie()))
                .andExpect(status().isNotFound());
        // Bloqueio em qualquer direção corta favoritar (404 genérico).
        mockMvc.perform(put("/users/favana/block").cookie(bruno.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + brunoPostId + "/favorite")
                        .cookie(ana.cookie()))
                .andExpect(status().isNotFound());
    }
}
