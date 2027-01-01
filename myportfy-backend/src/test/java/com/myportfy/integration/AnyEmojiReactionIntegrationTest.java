package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Reação com qualquer emoji (#855): o lote aceita um grafema fora
 * dos cinco antigos, canoniza o VS16 na escrita (❤ e ❤️ caem no
 * mesmo grupo), descarta o item de emoji inválido sem derrubar o
 * lote e o "quem reagiu" devolve os grupos com contagem cheia,
 * filtra por grupo com cursor e recusa filtro inválido com 422.
 */
class AnyEmojiReactionIntegrationTest extends IntegrationTestSupport {

    private static final String CORACAO = "\u2764\uFE0F";
    private static final String CORACAO_SEM_VS16 = "\u2764";
    private static final String FOGO = "\uD83D\uDD25";
    private static final String PALMAS = "\uD83D\uDC4F";

    @Test
    void loteAceitaEmojiForaDosCincoECanonizaOVs16() throws Exception {
        LoginResult author = registerConfirmAndLogin("emoji-autor", "emoji-autor@example.com");
        LoginResult ana = registerConfirmAndLogin("emoji-ana", "emoji-ana@example.com");
        LoginResult beto = registerConfirmAndLogin("emoji-beto", "emoji-beto@example.com");
        String postId = createPost(author);

        // Fogo não existia no enum: entra como reação normalmente.
        reactToPostViaBatch(ana, postId, FOGO)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.results[0].type").value(FOGO))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].emoji").value(FOGO))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].count").value(1));

        // Ana manda o coração sem VS16; Beto manda com. Um grupo só.
        reactToPostViaBatch(ana, postId, CORACAO_SEM_VS16)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].type").value(CORACAO));
        reactToPostViaBatch(beto, postId, CORACAO)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].reactionSummary.length()").value(1))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].emoji").value(CORACAO))
                .andExpect(jsonPath("$.results[0].reactionSummary[0].count").value(2));

        // O feed lê o mesmo grupo único, e o meu emoji é o canonizado.
        mockMvc.perform(get("/posts/" + postId).cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.myReaction").value(CORACAO))
                .andExpect(jsonPath("$.reactionSummary.length()").value(1))
                .andExpect(jsonPath("$.reactionSummary[0].count").value(2));
    }

    @Test
    void loteDescartaEmojiInvalidoSemDerrubarOLote() throws Exception {
        LoginResult author = registerConfirmAndLogin("emoji2-autor", "emoji2-autor@example.com");
        LoginResult ana = registerConfirmAndLogin("emoji2-ana", "emoji2-ana@example.com");
        String postId = createPost(author);
        String otherPostId = createPost(author);

        // Nome do enum antigo não é emoji: descartado por item.
        reactToPostViaBatch(ana, postId, "LIKE")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        // Dois grafemas também não.
        reactToPostViaBatch(ana, postId, CORACAO + CORACAO)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("DISCARDED"))
                .andExpect(jsonPath("$.results[0].code").doesNotExist());
        // E o lote segue vivo para o item válido seguinte.
        reactToPostViaBatch(ana, otherPostId, PALMAS)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        mockMvc.perform(get("/posts/" + postId).cookie(ana.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(0));
    }

    @Test
    void quemReagiuAgrupaFiltraPorGrupoERecusaFiltroInvalido() throws Exception {
        LoginResult author = registerConfirmAndLogin("emoji3-autor", "emoji3-autor@example.com");
        LoginResult ana = registerConfirmAndLogin("emoji3-ana", "emoji3-ana@example.com");
        LoginResult beto = registerConfirmAndLogin("emoji3-beto", "emoji3-beto@example.com");
        LoginResult caio = registerConfirmAndLogin("emoji3-caio", "emoji3-caio@example.com");
        String postId = createPost(author);

        reactToPostViaBatch(ana, postId, FOGO);
        reactToPostViaBatch(beto, postId, FOGO);
        reactToPostViaBatch(caio, postId, CORACAO);

        // Grupos com a contagem cheia, contagem desc; total é a soma.
        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3))
                .andExpect(jsonPath("$.groups.length()").value(2))
                .andExpect(jsonPath("$.groups[0].emoji").value(FOGO))
                .andExpect(jsonPath("$.groups[0].count").value(2))
                .andExpect(jsonPath("$.groups[1].emoji").value(CORACAO))
                .andExpect(jsonPath("$.groups[1].count").value(1))
                .andExpect(jsonPath("$.total").value(3))
                .andExpect(jsonPath("$.items[0].emoji").exists());

        // Filtrado pelo grupo: só quem reagiu com fogo, e os grupos
        // continuam os do post inteiro.
        MvcResult filtered = mockMvc.perform(get("/posts/" + postId + "/reactions")
                        .param("type", FOGO)
                        .param("limit", "1")
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].emoji").value(FOGO))
                .andExpect(jsonPath("$.groups.length()").value(2))
                .andExpect(jsonPath("$.nextCursor").exists())
                .andReturn();
        String cursor = com.jayway.jsonpath.JsonPath.read(filtered.getResponse().getContentAsString(), "$.nextCursor");
        assertThat(cursor).isNotBlank();
        mockMvc.perform(get("/posts/" + postId + "/reactions")
                        .param("type", FOGO)
                        .param("limit", "1")
                        .param("cursor", cursor)
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].emoji").value(FOGO))
                .andExpect(jsonPath("$.items[0].user.username").isNotEmpty());

        // O filtro também canoniza: coração sem VS16 acha o grupo.
        mockMvc.perform(get("/posts/" + postId + "/reactions")
                        .param("type", CORACAO_SEM_VS16)
                        .cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].user.username").value("emoji3-caio"));

        // Filtro que não é emoji: 422 com o código estável.
        mockMvc.perform(get("/posts/" + postId + "/reactions")
                        .param("type", "LIKE")
                        .cookie(author.cookie()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("REACTION_EMOJI_INVALID"));
    }

    // #1224: os grupos do "quem reagiu" são só do post consultado,
    // mesmo com outro post cheio de reações de outros emojis. A
    // subconsulta dos grupos correlaciona pelo post dentro dela;
    // antes agregava a tabela inteira e filtrava no fim.
    @Test
    void quemReagiuMostraSoOsGruposDoPostConsultado() throws Exception {
        LoginResult author = registerConfirmAndLogin("emoji4-autor", "emoji4-autor@example.com");
        LoginResult ana = registerConfirmAndLogin("emoji4-ana", "emoji4-ana@example.com");
        LoginResult beto = registerConfirmAndLogin("emoji4-beto", "emoji4-beto@example.com");
        LoginResult caio = registerConfirmAndLogin("emoji4-caio", "emoji4-caio@example.com");
        String postId = createPost(author);
        String otherPostId = createPost(author);

        reactToPostViaBatch(ana, postId, FOGO);
        reactToPostViaBatch(ana, otherPostId, PALMAS);
        reactToPostViaBatch(beto, otherPostId, PALMAS);
        reactToPostViaBatch(caio, otherPostId, CORACAO);

        mockMvc.perform(get("/posts/" + postId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups.length()").value(1))
                .andExpect(jsonPath("$.groups[0].emoji").value(FOGO))
                .andExpect(jsonPath("$.groups[0].count").value(1))
                .andExpect(jsonPath("$.total").value(1));

        mockMvc.perform(get("/posts/" + otherPostId + "/reactions").cookie(author.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups.length()").value(2))
                .andExpect(jsonPath("$.total").value(3));
    }

    private String createPost(LoginResult author) throws Exception {
        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return created.getResponse().getContentAsString();
    }
}
