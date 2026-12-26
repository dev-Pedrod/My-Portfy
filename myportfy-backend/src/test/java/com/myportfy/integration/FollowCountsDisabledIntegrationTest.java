package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Regressão da #802: conta desativada (janela de 30 dias da exclusão)
 * some da lista de seguidores/seguindo, então também não pode somar
 * nos contadores — cabeçalho do perfil, resposta do seguir e a
 * paginação das listas usam a mesma régua.
 */
class FollowCountsDisabledIntegrationTest extends IntegrationTestSupport {

    @Test
    void seguidorDesativadoNaoContaNemAparece() throws Exception {
        LoginResult alvo = registerConfirmAndLogin("c802alvo", "c802alvo@example.com");
        LoginResult ativo = registerConfirmAndLogin("c802ativo", "c802ativo@example.com");
        LoginResult some = registerConfirmAndLogin("c802some", "c802some@example.com");

        mockMvc.perform(put("/users/c802alvo/follow").cookie(ativo.cookie())).andExpect(status().isOk());
        // O que desativa segue por último: é o mais recente da lista.
        mockMvc.perform(put("/users/c802alvo/follow").cookie(some.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/users/c802alvo/profile").cookie(ativo.cookie()))
                .andExpect(jsonPath("$.followerCount").value(2));

        mockMvc.perform(delete("/users/" + some.userId()).cookie(some.cookie())).andExpect(status().isNoContent());

        // Contador do cabeçalho concorda com a lista: só o ativo.
        mockMvc.perform(get("/users/c802alvo/profile").cookie(ativo.cookie()))
                .andExpect(jsonPath("$.followerCount").value(1));
        mockMvc.perform(get("/users/c802alvo/followers").cookie(ativo.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value("c802ativo"));

        // Página de tamanho 1 não encolhe com a linha do desativado:
        // a paginação filtra antes do limit.
        mockMvc.perform(get("/users/c802alvo/followers").param("size", "1").cookie(ativo.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value("c802ativo"));

        // A resposta do seguir traz o contador já corrigido.
        LoginResult terceiro = registerConfirmAndLogin("c802terceiro", "c802terceiro@example.com");
        mockMvc.perform(put("/users/c802alvo/follow").cookie(terceiro.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.followerCount").value(2));

        // E o lote de seguir (#791) responde com a mesma régua.
        LoginResult quarto = registerConfirmAndLogin("c802quarto", "c802quarto@example.com");
        long agora = System.currentTimeMillis();
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(quarto.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"userId\":\"" + alvo.userId() + "\",\"following\":true,\"at\":" + agora
                                + "}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].followerCount").value(3));
    }

    @Test
    void seguidoDesativadoNaoContaNemAparece() throws Exception {
        LoginResult fonte = registerConfirmAndLogin("c802fonte", "c802fonte@example.com");
        LoginResult ativo = registerConfirmAndLogin("c802destino", "c802destino@example.com");
        LoginResult some = registerConfirmAndLogin("c802some2", "c802some2@example.com");

        mockMvc.perform(put("/users/c802destino/follow").cookie(fonte.cookie())).andExpect(status().isOk());
        mockMvc.perform(put("/users/c802some2/follow").cookie(fonte.cookie())).andExpect(status().isOk());
        mockMvc.perform(get("/users/c802fonte/profile").cookie(fonte.cookie()))
                .andExpect(jsonPath("$.followingCount").value(2));

        mockMvc.perform(delete("/users/" + some.userId()).cookie(some.cookie())).andExpect(status().isNoContent());

        mockMvc.perform(get("/users/c802fonte/profile").cookie(fonte.cookie()))
                .andExpect(jsonPath("$.followingCount").value(1));
        mockMvc.perform(get("/users/c802fonte/following").cookie(fonte.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].username").value("c802destino"));
    }
}
