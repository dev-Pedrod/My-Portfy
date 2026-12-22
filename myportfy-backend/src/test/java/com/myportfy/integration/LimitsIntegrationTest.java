package com.myportfy.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Tetos de payload/coleções (#319). */
class LimitsIntegrationTest extends IntegrationTestSupport {

    @Test
    void corpoJsonAcimaDoTetoRetorna413() throws Exception {
        String huge = "{\"title\":\"x\",\"content\":\""
                + "a".repeat(2 * 1024 * 1024) + "\"}";
        mockMvc.perform(post("/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(huge))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"));
    }

    @Test
    void navbarAcimaDeVinteItensRetorna422() throws Exception {
        LoginResult user = registerConfirmAndLogin(
                "limitnav", "limitnav@example.com");
        String sections = IntStream.range(0, 21)
                .mapToObj(i -> "\"secao" + i + "\"")
                .collect(Collectors.joining(","));
        mockMvc.perform(put("/templates/navbar").cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sections\":[" + sections + "]}"))
                .andExpect(status().isUnprocessableEntity());
        String ok = IntStream.range(0, 20)
                .mapToObj(i -> "\"secao" + i + "\"")
                .collect(Collectors.joining(","));
        mockMvc.perform(put("/templates/navbar").cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sections\":[" + ok + "]}"))
                .andExpect(status().isOk());
    }

    @Test
    void maisDeDezCategoriasRetorna422() throws Exception {
        LoginResult user = registerConfirmAndLogin(
                "limitcat", "limitcat@example.com");
        String ids = IntStream.rangeClosed(1, 11)
                .mapToObj(String::valueOf)
                .collect(Collectors.joining(","));
        mockMvc.perform(post("/posts").cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"t\",\"content\":\"c\","
                                + "\"categoriesId\":[" + ids + "]}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void buscaLimitaTamanhoDaPagina() throws Exception {
        LoginResult user = registerConfirmAndLogin(
                "limitsearch", "limitsearch@example.com");
        mockMvc.perform(get("/search").param("q", "a")
                        .param("size", "500").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.size").value(50));
    }
}
