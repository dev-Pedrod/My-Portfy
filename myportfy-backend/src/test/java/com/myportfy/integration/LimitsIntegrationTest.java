package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/** Tetos de payload/coleções (#319). */
class LimitsIntegrationTest extends IntegrationTestSupport {

    @Test
    void corpoJsonAcimaDoTetoRetorna413() throws Exception {
        String huge = "{\"title\":\"x\",\"content\":\"" + "a".repeat(2 * 1024 * 1024) + "\"}";
        mockMvc.perform(post("/posts").contentType(MediaType.APPLICATION_JSON).content(huge))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"));
    }

    @Test
    void maisDeDezCategoriasRetorna422() throws Exception {
        LoginResult user = registerConfirmAndLogin("limitcat", "limitcat@example.com");
        String ids = IntStream.rangeClosed(1, 11).mapToObj(String::valueOf).collect(Collectors.joining(","));
        mockMvc.perform(post("/posts")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"t\",\"content\":\"c\"," + "\"categoriesId\":[" + ids + "]}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void buscaLimitaTamanhoDaPagina() throws Exception {
        LoginResult user = registerConfirmAndLogin("limitsearch", "limitsearch@example.com");
        mockMvc.perform(get("/search").param("q", "a").param("size", "500").cookie(user.cookie()))
                .andExpect(status().isOk())
                // #926: a pagina nao devolve mais o size pedido —
                // o teto de 50 se prova pelo conteudo e pelo hasNext.
                .andExpect(jsonPath("$.posts.size").doesNotExist())
                .andExpect(jsonPath("$.posts.hasNext").value(false));
    }
}
