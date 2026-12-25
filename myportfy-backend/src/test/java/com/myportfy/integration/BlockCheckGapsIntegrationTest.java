package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Bloqueio bilateral vale em toda a superfície pública: re-favoritar
 * post salvo antes do bloqueio responde o 404 genérico, e a aba de
 * atividade de um perfil não expõe título/autoria de post nem alvo de
 * follow de quem tem bloqueio com quem está olhando.
 */
class BlockCheckGapsIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private LoginResult fan;
    private LoginResult owner;
    private LoginResult viewer;
    private String postId;

    @BeforeEach
    void seed() throws Exception {
        author = registerConfirmAndLogin("autorlacuna", "autorlacuna@test.com");
        fan = registerConfirmAndLogin("falacuna", "falacuna@test.com");
        owner = registerConfirmAndLogin("donolacuna", "donolacuna@test.com");
        viewer = registerConfirmAndLogin("olholacuna", "olholacuna@test.com");
        postId = createPost();
    }

    private String createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do autor lacuna\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    @Test
    void refavoritarAposBloqueioResponde404Generico() throws Exception {
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(fan.cookie()))
                .andExpect(status().isOk());
        // Sem bloqueio, repetir é idempotente.
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(fan.cookie()))
                .andExpect(status().isOk());

        mockMvc.perform(put("/users/falacuna/block").cookie(author.cookie())).andExpect(status().isOk());

        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(fan.cookie()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("POST_NOT_FOUND"));
    }

    // Regressão da #381 — coberto por este teste (auditoria #734).
    @Test
    void atividadeNaoExpoePostNemAlvoComBloqueioParaQuemOlha() throws Exception {
        // Dono segue o autor e comenta no post dele: 2 atividades.
        mockMvc.perform(put("/users/autorlacuna/follow").cookie(owner.cookie())).andExpect(status().isOk());
        mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(owner.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Oi autor\"}"))
                .andExpect(status().isCreated());

        // Sem bloqueio, quem olha vê as duas, com título e alvo.
        mockMvc.perform(get("/users/donolacuna/activity").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].postTitle").value("Post do autor lacuna"))
                .andExpect(jsonPath("$.items[1].targetUsername").value("autorlacuna"));

        // Autor bloqueia quem olha: as duas atividades somem para ele.
        mockMvc.perform(put("/users/olholacuna/block").cookie(author.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/users/donolacuna/activity").cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));

        // O dono continua vendo a própria atividade normalmente.
        mockMvc.perform(get("/users/donolacuna/activity").cookie(owner.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2));
    }
}
