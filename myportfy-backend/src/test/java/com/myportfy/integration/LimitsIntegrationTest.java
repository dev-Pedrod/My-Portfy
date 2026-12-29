package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/** Tetos de payload/coleções (#319) e do corpo JSON (#1094). */
class LimitsIntegrationTest extends IntegrationTestSupport {

    @Test
    void corpoJsonAcimaDoTetoRetorna413() throws Exception {
        // #1094: o teto do corpo JSON é 1 MB — o conteúdo abaixo
        // sozinho já passa dele, sem contar o envelope JSON.
        String huge = "{\"title\":\"x\",\"content\":\"" + "a".repeat(1024 * 1024 + 1024) + "\"}";
        mockMvc.perform(post("/posts").contentType(MediaType.APPLICATION_JSON).content(huge))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"));
    }

    @Test
    void postComConteudoNoLimiteDoCampoPassaPeloTetoDoCorpo() throws Exception {
        // #1094: o maior corpo legítimo do produto segue passando —
        // post no teto do campo: 12.000 caracteres no fio, com o
        // texto puro no teto dele (1.500, sem a marcação; ver
        // #1042): texto máximo num link de URL longa.
        LoginResult user = registerConfirmAndLogin("limitpost", "limitpost@example.com");
        String content =
                "rich:v1:<a href=\\\"https://example.com/" + "x".repeat(10_457) + "\\\">" + "a".repeat(1_500) + "</a>";
        String body = "{\"title\":\"t\",\"content\":\"" + content + "\"}";
        mockMvc.perform(post("/posts")
                        .cookie(user.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    @Test
    void loteDeCinquentaReacoesPassaPeloTetoDoCorpo() throws Exception {
        // #1094: lote no teto de itens (50) segue passando.
        LoginResult author = registerConfirmAndLogin("limitloteautor", "limitloteautor@example.com");
        LoginResult reactor = registerConfirmAndLogin("limitlotereator", "limitlotereator@example.com");
        String postId = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"t\",\"content\":\"c\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString()
                .trim();
        long now = System.currentTimeMillis();
        String items = IntStream.range(0, 50)
                .mapToObj(i -> "{\"target\":\"POST\",\"id\":\"" + postId + "\",\"type\":\"\u2764\uFE0F\",\"at\":"
                        + (now + i) + "}")
                .collect(Collectors.joining(","));
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[" + items + "]}"))
                .andExpect(status().isOk());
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
