package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Privacidade da aba de atividade (#505): comentário ocultado pela
 * moderação não vaza para terceiros/anônimos, e o username de autor
 * de post não é exposto (o campo saiu da resposta na #616).
 */
class ProfileActivityPrivacyIntegrationTest extends IntegrationTestSupport {

    @Test
    void comentarioOcultoSomeParaTerceirosEAutorDoPostDesativadoNaoExpoeUsername() throws Exception {
        LoginResult author = registerConfirmAndLogin("ativautor", "ativautor@example.com");
        LoginResult commenter = registerConfirmAndLogin("ativcomenta", "ativcomenta@example.com");
        LoginResult third = registerConfirmAndLogin("ativterceiro", "ativterceiro@example.com");

        MvcResult postResult = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post da atividade\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = postResult.getResponse().getContentAsString();

        MvcResult commentResult = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(commenter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário que será ocultado\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String commentPublicId =
                com.jayway.jsonpath.JsonPath.read(commentResult.getResponse().getContentAsString(), "$.publicId");

        // Base: um terceiro logado vê o item com o comentário e o
        // título do post (a atividade exige login desde a #598).
        mockMvc.perform(get("/users/ativcomenta/activity").cookie(third.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].type").value("COMMENT"))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post da atividade"))
                .andExpect(jsonPath("$.items[0].comment.content").value("Comentário que será ocultado"));

        // Moderação oculta o comentário (hidden_at preenchido).
        entityManager
                .createNativeQuery("update post_comments set hidden_at = current_timestamp where public_id = :pid")
                .setParameter("pid", java.util.UUID.fromString(commentPublicId))
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        // Terceiro logado não vê mais o item; anônimo nem entra
        // (401 desde a #598); o autor do comentário continua vendo
        // a própria atividade.
        mockMvc.perform(get("/users/ativcomenta/activity").cookie(third.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/users/ativcomenta/activity")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/users/ativcomenta/activity").cookie(commenter.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1));

        // Autor do post desativado: o item continua visível para o
        // dono e nenhum username de autor aparece na resposta.
        entityManager
                .createNativeQuery("update _user set disabled_at = current_timestamp where username = 'ativautor'")
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/users/ativcomenta/activity").cookie(commenter.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].postAuthorUsername").doesNotExist());
    }

    // Regressão da #695 — coberto por este teste (auditoria #734).
    @Test
    void interacaoNoProprioPostNaoViraAtividadeMasNoPostAlheioVira() throws Exception {
        LoginResult author = registerConfirmAndLogin("autoautor", "autoautor@example.com");
        LoginResult other = registerConfirmAndLogin("autooutro", "autooutro@example.com");

        MvcResult ownPost = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do autor\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String ownPostId = ownPost.getResponse().getContentAsString();
        MvcResult otherPost = mockMvc.perform(post("/posts")
                        .cookie(other.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do outro\",\"content\":\"Conteúdo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String otherPostId = otherPost.getResponse().getContentAsString();

        // Comentar e reagir no PRÓPRIO post: nada entra na aba.
        mockMvc.perform(post("/posts/" + ownPostId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário no meu post\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/posts/" + ownPostId + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/autoautor/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));

        // Comentar e reagir no post ALHEIO: os dois itens aparecem.
        mockMvc.perform(post("/posts/" + otherPostId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentário no post alheio\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/posts/" + otherPostId + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/users/autoautor/activity").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2));
    }
}
