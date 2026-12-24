package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Rotas de usuário só aceitam o publicId (#592): o id sequencial vira
 * 404 com o código estável da área, igual a recurso inexistente — a
 * compatibilidade numérica transitória das migrações de publicId
 * (#567/#569/#570/#571) acabou.
 */
class PublicRoutesPublicIdOnlyIntegrationTest extends IntegrationTestSupport {

    @Test
    void sequentialIdsAreNotFoundOnUserRoutes() throws Exception {
        LoginResult author = registerConfirmAndLogin("autor-rotas", "autor-rotas@example.com");
        String postPublicId = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post das rotas\",\"content\":\"Conteúdo.\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString()
                .trim();

        // Detalhe público: UUID funciona, número é 404.
        mockMvc.perform(get("/posts/" + postPublicId)).andExpect(status().isOk());
        mockMvc.perform(get("/posts/1"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        // Escrita por número: favorito e comentário são 404.
        mockMvc.perform(put("/posts/1/favorite").cookie(author.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(post("/posts/1/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"oi\"}"))
                .andExpect(status().isNotFound());

        // Usuário e notificação por número: 404.
        mockMvc.perform(get("/users/1").cookie(author.cookie())).andExpect(status().isNotFound());
        mockMvc.perform(post("/notifications/1/read").cookie(author.cookie())).andExpect(status().isNotFound());

        // Denúncia só com targetId numérico (sem targetPublicId): 404.
        mockMvc.perform(post("/reports")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetId\":1,\"reason\":\"SPAM\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TARGET_NOT_FOUND"));
    }
}
