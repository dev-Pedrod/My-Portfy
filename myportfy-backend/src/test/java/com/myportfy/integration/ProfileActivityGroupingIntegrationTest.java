package com.myportfy.integration;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #1062: a lista de interações do perfil agrupa por
 * post — um item por post, com tipo e horário da primeira ação do
 * dono naquele post e o comentário mais recente dele exibido quando
 * houver. Desfazer promove a ação mais antiga restante e a
 * paginação conta posts, não ações.
 */
class ProfileActivityGroupingIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult actor;
    private String postA;
    private String postB;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("agrupautor", "agrupautor@example.com");
        actor = registerConfirmAndLogin("agrupator", "agrupator@example.com");
        postA = createPost(author, "Post A do agrupamento");
        postB = createPost(author, "Post B do agrupamento");
    }

    private String createPost(LoginResult user, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String comment(LoginResult user, String postId, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    @Test
    void reagirEComentarNoMesmoPostGeraUmItemDaPrimeiraAcao() throws Exception {
        reactToPostViaBatch(actor, postA, "\u2764\uFE0F").andExpect(status().isOk());
        comment(actor, postA, "Comentário depois da reação");

        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].type").value("REACTION"))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post A do agrupamento"))
                .andExpect(jsonPath("$.items[0].comment.content").value("Comentário depois da reação"));
    }

    @Test
    void comentarVariasVezesGeraUmItemComComentarioMaisRecente() throws Exception {
        comment(actor, postA, "Primeiro comentário");
        comment(actor, postA, "Segundo comentário");
        comment(actor, postA, "Terceiro comentário");

        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].type").value("COMMENT"))
                .andExpect(jsonPath("$.items[0].comment.content").value("Terceiro comentário"));
    }

    @Test
    void comentarEReagirGeraUmItemDeComentario() throws Exception {
        comment(actor, postA, "Comentário antes da reação");
        reactToPostViaBatch(actor, postA, "\u2764\uFE0F").andExpect(status().isOk());

        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].type").value("COMMENT"))
                .andExpect(jsonPath("$.items[0].comment.content").value("Comentário antes da reação"));
    }

    @Test
    void desfazerPrimeiraAcaoPromoveAMaisAntigaRestante() throws Exception {
        reactToPostViaBatch(actor, postA, "\u2764\uFE0F").andExpect(status().isOk());
        String commentId = comment(actor, postA, "Comentário que fica");

        // Tira a reação (a primeira ação): o item passa a ser o do
        // comentário, que continua exibido.
        reactToPostViaBatch(actor, postA, null).andExpect(status().isOk());
        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].type").value("COMMENT"))
                .andExpect(jsonPath("$.items[0].comment.content").value("Comentário que fica"));

        // Apaga o comentário: nada resta naquele post, o item some.
        mockMvc.perform(delete("/posts/" + postA + "/comments/" + commentId).cookie(actor.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void ordemSegueAPrimeiraAcaoENaoAMaisRecente() throws Exception {
        reactToPostViaBatch(actor, postA, "\u2764\uFE0F").andExpect(status().isOk());
        reactToPostViaBatch(actor, postB, "\u2764\uFE0F").andExpect(status().isOk());
        // Ação mais nova de todas é no post A, mas a primeira ação
        // dele é a mais antiga: quem lidera é o post B.
        comment(actor, postA, "Comentário tardio no post A");

        mockMvc.perform(get("/users/agrupator/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post B do agrupamento"))
                .andExpect(jsonPath("$.items[1].postTitle").value("Post A do agrupamento"))
                .andExpect(jsonPath("$.items[1].comment.content").value("Comentário tardio no post A"));
    }

    @Test
    void paginacaoContaPostsNaoAcoes() throws Exception {
        reactToPostViaBatch(actor, postA, "\u2764\uFE0F").andExpect(status().isOk());
        comment(actor, postA, "Comentário no post A");
        reactToPostViaBatch(actor, postB, "\u2764\uFE0F").andExpect(status().isOk());
        comment(actor, postB, "Comentário no post B");

        // Quatro ações, dois posts: duas páginas de um item.
        MvcResult first = mockMvc.perform(
                        get("/users/agrupator/activity").param("size", "1").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post B do agrupamento"))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.nextCursor");
        mockMvc.perform(get("/users/agrupator/activity")
                        .param("size", "1")
                        .param("cursor", cursor)
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post A do agrupamento"))
                .andExpect(jsonPath("$.nextCursor").value(nullValue()));
    }
}
