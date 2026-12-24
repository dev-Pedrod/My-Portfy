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
 * Página de comentários-raiz não pode custar queries por raiz: o nº
 * de statements tem que ser o mesmo com 2 ou com 10 raízes. Desde a
 * #606 a página não traz respostas aninhadas — a raiz carrega o
 * replyCount do fio inteiro e o fio vem plano, em 1 query por
 * página, pelo endpoint de respostas.
 */
@TestPropertySource(
        properties = "spring.jpa.properties.hibernate.session_factory.statement_inspector="
                + "com.myportfy.integration.CountingStatementInspector")
class CommentRepliesBatchIntegrationTest extends IntegrationTestSupport {

    private LoginResult author;
    private String firstRootPublicId;
    private String firstReplyPublicId;

    private String createPost() throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String comment(String postId, String content, String parentPublicId) throws Exception {
        String body = parentPublicId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentPublicId\":\"" + parentPublicId + "\"}";
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    /** Raízes com 7 respostas cada; a primeira ainda ganha uma resposta a resposta. */
    private String seedPostWithRoots(int roots) throws Exception {
        String postId = createPost();
        for (int r = 0; r < roots; r++) {
            String rootId = comment(postId, "raiz-" + r, null);
            if (r == 0) {
                firstRootPublicId = rootId;
            }
            for (int i = 0; i < 7; i++) {
                String replyId = comment(postId, "resposta-" + r + "-" + i, rootId);
                if (r == 0 && i == 0) {
                    firstReplyPublicId = replyId;
                    // Resposta a resposta: no fio plano vira irmã da
                    // raiz, não um nível novo (#606).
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

    private int statementsForCommentsPage(String postId) throws Exception {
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
        String smallPost = seedPostWithRoots(2);
        String bigPost = seedPostWithRoots(10);

        // Conteúdo preservado: ordem, contador do fio (7 respostas +
        // a resposta-a-resposta, agora irmã) e minha reação na raiz.
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(get("/posts/" + bigPost + "/comments")
                        .param("limit", "20")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(10))
                .andExpect(jsonPath("$.items[0].content").value("raiz-0"))
                .andExpect(jsonPath("$.items[0].replyCount").value(8))
                .andExpect(jsonPath("$.items[0].myReactionType").value("CLAP"))
                .andExpect(jsonPath("$.items[0].replies").doesNotExist())
                .andExpect(jsonPath("$.items[9].content").value("raiz-9"))
                .andExpect(jsonPath("$.items[9].replyCount").value(7));

        // O fio inteiro vem plano pelo endpoint de respostas: raiz +
        // 8 respostas em (created_at, id), a ex-aninhada como irmã
        // com replyTo para a resposta que a originou.
        mockMvc.perform(get("/posts/" + bigPost + "/comments/" + firstRootPublicId + "/replies")
                        .param("limit", "20")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(9))
                .andExpect(jsonPath("$.items[0].content").value("raiz-0"))
                .andExpect(jsonPath("$.items[1].content").value("resposta-0-0"))
                .andExpect(jsonPath("$.items[1].myReactionType").value("IDEA"))
                .andExpect(jsonPath("$.items[2].content").value("aninhada"))
                .andExpect(jsonPath("$.items[2].depth").value(1))
                .andExpect(jsonPath("$.items[2].replyTo.username").value("perfautor"))
                .andExpect(jsonPath("$.items[2].replyTo.publicId").value(firstReplyPublicId))
                .andExpect(jsonPath("$.items[8].content").value("resposta-0-6"));

        int small = statementsForCommentsPage(smallPost);
        int big = statementsForCommentsPage(bigPost);
        assertEquals(
                small,
                big,
                "statements da página não podem crescer com o nº de raízes (2 raízes=" + small + ", 10 raízes=" + big
                        + ")");

        // Relevância paginada: raiz reagida primeiro e o cursor de
        // score continua a página sem repetir raiz.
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
        String postA = createPost();
        String postB = createPost();
        comment(postA, "sem reacao", null);
        String relevante = comment(postA, "mais relevante", null);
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
