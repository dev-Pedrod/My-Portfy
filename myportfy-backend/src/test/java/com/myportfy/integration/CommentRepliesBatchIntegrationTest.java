package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Página de comentários-raiz não pode custar 1 query de respostas (mais
 * contadores e minhas reações) por raiz: o nº de statements tem que ser o
 * mesmo com 2 ou com 10 raízes, preservando limite/ordem das primeiras
 * respostas, replyCount e myReactionType de raízes e respostas.
 */
@TestPropertySource(
        properties = "spring.jpa.properties.hibernate.session_factory.statement_inspector="
                + "com.myportfy.integration.CountingStatementInspector")
class CommentRepliesBatchIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;

    private long createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return Long.parseLong(result.getResponse().getContentAsString());
    }

    private long comment(long postId, String content, Long parentId) throws Exception {
        String body = parentId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentId\":" + parentId + "}";
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        int start = json.indexOf("\"id\":") + 5;
        return Long.parseLong(json.substring(start, json.indexOf(',', start)).trim());
    }

    /** Raízes com 7 respostas cada (a página mostra só as 5 primeiras). */
    private long seedPostWithRoots(int roots) throws Exception {
        long postId = createPost();
        for (int r = 0; r < roots; r++) {
            long rootId = comment(postId, "raiz-" + r, null);
            for (int i = 0; i < 7; i++) {
                long replyId = comment(postId, "resposta-" + r + "-" + i, rootId);
                if (r == 0 && i == 0) {
                    // Resposta aninhada: replyCount da primeira resposta = 1.
                    comment(postId, "aninhada", replyId);
                    mockMvc.perform(put("/posts/" + postId + "/comments/" + rootId + "/reactions/me")
                                    .cookie(author.cookie())
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"type\":\"CLAP\"}"))
                            .andExpect(status().isOk());
                    mockMvc.perform(put("/posts/" + postId + "/comments/" + replyId + "/reactions/me")
                                    .cookie(author.cookie())
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"type\":\"IDEA\"}"))
                            .andExpect(status().isOk());
                }
            }
        }
        return postId;
    }

    private int statementsForCommentsPage(long postId) throws Exception {
        entityManager.flush();
        entityManager.clear();
        CountingStatementInspector.reset();
        mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("limit", "20")
                        .cookie(author.cookie()))
                .andExpect(status().isOk());
        int count = CountingStatementInspector.COUNT.get();
        System.out.println("[perf] GET comments post=" + postId + " statements=" + count);
        CountingStatementInspector.STATEMENTS.forEach(sql -> System.out.println("[perf]   " + sql));
        return count;
    }

    @Test
    void paginaDeComentariosNaoEscalaQueriesComNumeroDeRaizes() throws Exception {
        author = registerConfirmAndLogin("perfautor", "perfautor@example.com");
        long smallPost = seedPostWithRoots(2);
        long bigPost = seedPostWithRoots(10);

        // Conteúdo preservado: limite de 5, ordem, contadores e minhas reações.
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(get("/posts/" + bigPost + "/comments")
                        .param("limit", "20")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(10))
                .andExpect(jsonPath("$.items[0].content").value("raiz-0"))
                .andExpect(jsonPath("$.items[0].replyCount").value(7))
                .andExpect(jsonPath("$.items[0].myReactionType").value("CLAP"))
                .andExpect(jsonPath("$.items[0].replies.length()").value(5))
                .andExpect(jsonPath("$.items[0].replies[0].content").value("resposta-0-0"))
                .andExpect(jsonPath("$.items[0].replies[0].replyCount").value(1))
                .andExpect(jsonPath("$.items[0].replies[0].myReactionType").value("IDEA"))
                .andExpect(jsonPath("$.items[0].replies[4].content").value("resposta-0-4"))
                .andExpect(jsonPath("$.items[9].content").value("raiz-9"))
                .andExpect(jsonPath("$.items[9].replies.length()").value(5))
                .andExpect(jsonPath("$.items[9].replies[4].content").value("resposta-9-4"));

        int small = statementsForCommentsPage(smallPost);
        int big = statementsForCommentsPage(bigPost);
        assertEquals(
                small,
                big,
                "statements da página não podem crescer com o nº de raízes (2 raízes=" + small + ", 10 raízes=" + big
                        + ")");

        // Relevância paginada: raiz reagida primeiro, respostas em lote e
        // cursor de score continua a página sem repetir raiz.
        entityManager.flush();
        entityManager.clear();
        MvcResult relevant = mockMvc.perform(get("/posts/" + bigPost + "/comments")
                        .param("sort", "relevant")
                        .param("limit", "2")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].content").value("raiz-0"))
                .andExpect(jsonPath("$.items[0].author.username").value("perfautor"))
                .andExpect(jsonPath("$.items[0].replies.length()").value(5))
                .andReturn();
        String body = relevant.getResponse().getContentAsString();
        int cursorStart = body.indexOf("\"nextCursor\":\"") + 14;
        String cursor = body.substring(cursorStart, body.indexOf('"', cursorStart));
        mockMvc.perform(get("/posts/" + bigPost + "/comments")
                        .param("sort", "relevant")
                        .param("limit", "2")
                        .param("cursor", cursor)
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].content").value(org.hamcrest.Matchers.not("raiz-0")));
    }

    @Test
    void topCommentsEmLoteTrazOMaisRelevantePorPost() throws Exception {
        author = registerConfirmAndLogin("topautor", "topautor@example.com");
        long postA = createPost();
        long postB = createPost();
        comment(postA, "sem reacao", null);
        long relevante = comment(postA, "mais relevante", null);
        comment(postB, "unico do B", null);
        mockMvc.perform(put("/posts/" + postA + "/comments/" + relevante + "/reactions/me")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isOk());
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(get("/posts/top-comments")
                        .param("ids", postA + "," + postB)
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$['" + postA + "'].content").value("mais relevante"))
                .andExpect(jsonPath("$['" + postA + "'].myReactionType").value("LIKE"))
                .andExpect(jsonPath("$['" + postB + "'].content").value("unico do B"));
    }
}
