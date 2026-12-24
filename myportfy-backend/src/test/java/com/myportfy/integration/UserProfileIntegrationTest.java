package com.myportfy.integration;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Perfil público (#265): cabeçalho com contadores e posts recentes,
 * lista completa keyset, interações gravadas na ação e removidas ao
 * desfazer, privacidade do interruptor e bloqueio escondendo posts
 * e interações sem esconder o cabeçalho.
 */
class UserProfileIntegrationTest extends IntegrationTestSupport {

    private LoginResult ana;
    private LoginResult bruno;
    private String anaPostId;
    private String brunoPostId;

    @BeforeEach
    void setUp() throws Exception {
        ana = registerConfirmAndLogin("perfilana", "perfilana@example.com");
        bruno = registerConfirmAndLogin("perfilbruno", "perfilbruno@example.com");
        anaPostId = createPost(ana, "Post da Ana perfil");
        brunoPostId = createPost(bruno, "Post do Bruno perfil");
    }

    private String createPost(LoginResult author, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    @Test
    void perfilMostraCabecalhoContadoresEPostsRecentes() throws Exception {
        mockMvc.perform(put("/users/perfilana/follow").cookie(bruno.cookie())).andExpect(status().isOk());
        LoginResult terceiro = registerConfirmAndLogin("perfilterceiro", "perfilterceiro@example.com");

        // Terceiro sem relação lê o perfil; estado de quem olha vem
        // falso. Anônimo nem lê desde a #598.
        mockMvc.perform(get("/users/perfilana/profile")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/perfilana/profile").cookie(terceiro.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("perfilana"))
                .andExpect(jsonPath("$.followerCount").value(1))
                .andExpect(jsonPath("$.postCount").value(1))
                .andExpect(jsonPath("$.followedByMe").value(false))
                .andExpect(jsonPath("$.postsVisible").value(true))
                .andExpect(jsonPath("$.showInteractions").value(true))
                .andExpect(jsonPath("$.isMe").value(false))
                .andExpect(jsonPath("$.portfolioSlug").value("perfilana"))
                .andExpect(jsonPath("$.recentPosts[0].title").value("Post da Ana perfil"))
                .andExpect(jsonPath("$.hasMorePosts").value(false));

        mockMvc.perform(get("/users/perfilana/profile").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.followedByMe").value(true));
        mockMvc.perform(get("/users/perfilana/profile").cookie(ana.cookie()))
                .andExpect(jsonPath("$.isMe").value(true));

        mockMvc.perform(get("/users/naoexisteperfil/profile").cookie(ana.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/users/naoexisteperfil/posts").cookie(ana.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/users/naoexisteperfil/activity").cookie(ana.cookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void postsDoPerfilPaginamSemDuplicar() throws Exception {
        for (int i = 1; i <= 6; i++) {
            createPost(ana, "Post extra " + i);
        }
        // Recentes: só a publicação mais recente, com hasMore.
        mockMvc.perform(get("/users/perfilana/profile").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.recentPosts.length()").value(1))
                .andExpect(jsonPath("$.hasMorePosts").value(true))
                .andExpect(jsonPath("$.postCount").value(7));

        MvcResult first = mockMvc.perform(
                        get("/users/perfilana/posts").param("size", "3").cookie(bruno.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].title").value("Post extra 6"))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.nextCursor");
        mockMvc.perform(get("/users/perfilana/posts")
                        .param("size", "3")
                        .param("cursor", cursor)
                        .cookie(bruno.cookie()))
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].title").value("Post extra 3"))
                .andExpect(content().string(not(containsString("Post extra 6"))));
    }

    @Test
    void interacoesRefletemAcaoESomemAoDesfazer() throws Exception {
        // Bruno segue Ana, reage e comenta no post dela.
        mockMvc.perform(put("/users/perfilana/follow").cookie(bruno.cookie())).andExpect(status().isOk());
        mockMvc.perform(put("/posts/" + anaPostId + "/reactions/me")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        MvcResult comment = mockMvc.perform(post("/posts/" + anaPostId + "/comments")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Oi Ana\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentId =
                com.jayway.jsonpath.JsonPath.read(comment.getResponse().getContentAsString(), "$.publicId");

        mockMvc.perform(get("/users/perfilbruno/activity").cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.items[0].type").value("COMMENT"))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post da Ana perfil"))
                .andExpect(jsonPath("$.items[1].type").value("REACTION"))
                .andExpect(jsonPath("$.items[2].type").value("FOLLOW"))
                .andExpect(jsonPath("$.items[2].targetUsername").value("perfilana"));

        // Desfazer remove a atividade correspondente.
        mockMvc.perform(delete("/posts/" + anaPostId + "/comments/" + commentId).cookie(bruno.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/posts/" + anaPostId + "/reactions/me").cookie(bruno.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/users/perfilana/follow").cookie(bruno.cookie()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/perfilbruno/activity").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void interruptorDesligadoEscondeInteracoesDeTerceiros() throws Exception {
        mockMvc.perform(put("/posts/" + anaPostId + "/reactions/me")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());

        // Bruno desliga a exibição nas configurações (PUT /users/me).
        mockMvc.perform(put("/users/me")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Maria Silva\"," + "\"showInteractions\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.showInteractions").value(false));
        mockMvc.perform(get("/users/me").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.showInteractions").value(false));

        // Terceiro vê lista vazia; anônimo nem lê (#598); o dono
        // continua vendo.
        mockMvc.perform(get("/users/perfilbruno/activity").cookie(ana.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/users/perfilbruno/activity")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/perfilbruno/activity").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.items.length()").value(1));
        mockMvc.perform(get("/users/perfilbruno/profile").cookie(ana.cookie()))
                .andExpect(jsonPath("$.showInteractions").value(false));
    }

    @Test
    void bloqueadoVeCabecalhoSemPostsNemInteracoes() throws Exception {
        mockMvc.perform(put("/posts/" + anaPostId + "/reactions/me")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        // Ana bloqueia Bruno.
        mockMvc.perform(put("/users/perfilbruno/block").cookie(ana.cookie())).andExpect(status().isOk());

        // Bruno vê cabeçalho e slug do portfólio, sem posts/interações.
        mockMvc.perform(get("/users/perfilana/profile").cookie(bruno.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("perfilana"))
                .andExpect(jsonPath("$.portfolioSlug").value("perfilana"))
                .andExpect(jsonPath("$.postsVisible").value(false))
                .andExpect(jsonPath("$.recentPosts.length()").value(0));
        mockMvc.perform(get("/users/perfilana/posts").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/users/perfilana/activity").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.items.length()").value(0));
        // E não consegue seguir.
        mockMvc.perform(put("/users/perfilana/follow").cookie(bruno.cookie())).andExpect(status().isForbidden());

        // Silenciado, ao contrário, vê o perfil inteiro direto.
        mockMvc.perform(delete("/users/perfilbruno/block").cookie(ana.cookie())).andExpect(status().isOk());
        mockMvc.perform(put("/users/perfilana/mute")
                        .cookie(bruno.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"duration\":\"PERMANENT\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/perfilana/profile").cookie(bruno.cookie()))
                .andExpect(jsonPath("$.postsVisible").value(true))
                .andExpect(jsonPath("$.recentPosts.length()").value(1));
    }
}
