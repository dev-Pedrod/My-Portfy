package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #833: desativar a conta não revertia as contribuições
 * de engajamento dela nos posts de outros — os contadores
 * desnormalizados (reação, comentário, visualização, salvamento), o
 * {@code engagement_score} e as superfícies vivas (tipos acesos,
 * reply_count, contador de reação de comentário) seguiam contando a
 * conta desativada para sempre, como se ela estivesse ativa (a #802
 * corrigiu só seguidores/seguindo). Desativar reverte; reativar
 * dentro da janela de 30 dias restaura recomputando das linhas
 * vigentes; comentário apagado por terceiro durante a janela não
 * subtrai em dobro nem ressuscita na volta.
 */
class DisabledEngagementReversalIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private ConfirmationTokenService tokenService;

    private record Counters(int reactions, int comments, int views, int favorites, int score) {}

    @Test
    void desativarReverteEReativarRestaura() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c833autor", "c833autor@example.com");
        LoginResult ivo = registerConfirmAndLogin("c833ivo", "c833ivo@example.com");
        LoginResult vera = registerConfirmAndLogin("c833vera", "c833vera@example.com");
        String postId = createPost(autor);

        String raizAutor = comment(autor, postId, "raiz do autor", null);
        comment(ivo, postId, "resposta do ivo", raizAutor);
        String raizIvo = comment(ivo, postId, "raiz do ivo", null);
        comment(vera, postId, "resposta da vera", raizIvo);
        String raizVera = comment(vera, postId, "raiz da vera", null);

        reactToPostViaBatch(ivo, postId, "\u2764\uFE0F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        reactToPostViaBatch(vera, postId, "\uD83D\uDC4F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        reactToCommentViaBatch(ivo, raizVera, "\u2764\uFE0F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        mockMvc.perform(put("/posts/" + postId + "/favorite").cookie(ivo.cookie()))
                .andExpect(status().isOk());

        // Linha de base: ivo soma 12 na escada (3+4+5), vera soma 7 (3+4).
        assertThat(counters(postId)).isEqualTo(new Counters(2, 5, 2, 1, 19));
        assertThat(rootField(autor, postId, raizAutor, "replyCount")).isEqualTo(List.of(1));
        assertThat(rootField(autor, postId, raizIvo, "replyCount")).isEqualTo(List.of(1));
        assertThat(rootField(autor, postId, raizVera, "reactionCount")).isEqualTo(List.of(1));

        deactivate(ivo);

        // Tudo o que era do ivo some dos números; o da vera fica intacto.
        assertThat(counters(postId)).isEqualTo(new Counters(1, 3, 1, 0, 7));
        mockMvc.perform(get("/posts/" + postId).cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(1))
                .andExpect(jsonPath("$.commentCount").value(3))
                .andExpect(jsonPath("$.reactionSummary.length()").value(1))
                .andExpect(jsonPath("$.reactionSummary[0].emoji").value("\uD83D\uDC4F"));
        // A resposta do ivo não sustenta mais o reply_count da raiz do autor...
        assertThat(rootField(autor, postId, raizAutor, "replyCount")).isEqualTo(List.of(0));
        // ...mas a raiz do ivo segue listada (sem autor) e a resposta
        // da vera nela continua contando.
        assertThat(rootField(autor, postId, raizIvo, "replyCount")).isEqualTo(List.of(1));
        assertThat(rootAuthorIsNull(autor, postId, raizIvo)).isTrue();
        // A reação do ivo no comentário da vera some do contador e dos tipos.
        assertThat(rootField(autor, postId, raizVera, "reactionCount")).isEqualTo(List.of(0));
        assertThat(rootField(autor, postId, raizVera, "reactionSummary")).isEqualTo(List.of(List.of()));

        reactivate("c833ivo@example.com");

        // A volta restaura exatamente o estado de antes.
        assertThat(counters(postId)).isEqualTo(new Counters(2, 5, 2, 1, 19));
        mockMvc.perform(get("/posts/" + postId).cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reactionCount").value(2))
                .andExpect(jsonPath("$.commentCount").value(5))
                .andExpect(jsonPath("$.reactionSummary.length()").value(2))
                .andExpect(jsonPath("$.reactionSummary[0].emoji").value("\u2764\uFE0F"))
                .andExpect(jsonPath("$.reactionSummary[1].emoji").value("\uD83D\uDC4F"));
        assertThat(rootField(autor, postId, raizAutor, "replyCount")).isEqualTo(List.of(1));
        assertThat(rootField(autor, postId, raizVera, "reactionCount")).isEqualTo(List.of(1));
    }

    @Test
    void comentarioApagadoDuranteAJanelaNaoSubtraiEmDobroNemRessuscita() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c833dono", "c833dono@example.com");
        LoginResult ivo = registerConfirmAndLogin("c833some", "c833some@example.com");
        LoginResult vera = registerConfirmAndLogin("c833fica", "c833fica@example.com");
        String postId = createPost(autor);

        String raizIvo = comment(ivo, postId, "raiz do ivo", null);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));

        deactivate(ivo);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 0, 0, 0));

        // A vera comenta depois da desativação: o contador é dela.
        comment(vera, postId, "raiz da vera", null);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));

        // O dono do post apaga o comentário do ivo desativado: a
        // contribuição dele já foi revertida — nada pode sair de novo
        // dos contadores (sem a guarda, comia o comentário da vera).
        mockMvc.perform(delete("/posts/" + postId + "/comments/" + raizIvo).cookie(autor.cookie()))
                .andExpect(status().isNoContent());
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));

        reactivate("c833some@example.com");

        // A restauração recomputa das linhas vigentes: o comentário
        // apagado não volta a contar e não ressuscita na lista — mas
        // a visualização do ivo volta (a linha de post_view dele
        // segue existindo; apagar o comentário não "desvê" o post).
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 2, 0, 4));
        MvcResult roots = mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("limit", "50")
                        .cookie(autor.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        List<String> contents = JsonPath.read(roots.getResponse().getContentAsString(), "$.items[*].content");
        assertThat(contents).containsExactly("raiz da vera");
    }

    @Test
    void segundoCicloDeDesativacaoRefleteOEstadoVigente() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c833ciclo", "c833ciclo@example.com");
        LoginResult ivo = registerConfirmAndLogin("c833volta", "c833volta@example.com");
        String postId = createPost(autor);

        reactToPostViaBatch(ivo, postId, "\u2764\uFE0F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        comment(ivo, postId, "raiz do ivo", null);
        assertThat(counters(postId)).isEqualTo(new Counters(1, 1, 1, 0, 7));

        deactivate(ivo);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 0, 0, 0));

        reactivate("c833volta@example.com");
        assertThat(counters(postId)).isEqualTo(new Counters(1, 1, 1, 0, 7));

        // Sessão não volta com a conta (#763): entra de novo para agir.
        ivo = login("c833volta");
        // Ativo de novo, o ivo desreage: a segunda desativação reverte
        // só o que ainda existe (o comentário), sem resíduo da reação.
        reactToPostViaBatch(ivo, postId, null)
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        assertThat(counters(postId)).isEqualTo(new Counters(0, 1, 1, 0, 4));

        deactivate(ivo);
        assertThat(counters(postId)).isEqualTo(new Counters(0, 0, 0, 0, 0));
    }

    private String createPost(LoginResult author) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private String comment(LoginResult author, String postId, String content, String parentPublicId) throws Exception {
        String body = parentPublicId == null
                ? "{\"content\":\"" + content + "\"}"
                : "{\"content\":\"" + content + "\",\"parentPublicId\":\"" + parentPublicId + "\"}";
        MvcResult result = mockMvc.perform(post("/posts/" + postId + "/comments")
                        .cookie(author.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.publicId");
    }

    private void deactivate(LoginResult user) throws Exception {
        mockMvc.perform(delete("/users/" + user.userId()).cookie(user.cookie())).andExpect(status().isNoContent());
    }

    private void reactivate(String email) throws Exception {
        String token = UUID.randomUUID().toString();
        tokenService.create(new ConfirmationToken(
                token, LocalDateTime.now().plusHours(1), email, TokenPurpose.ACCOUNT_REACTIVATION));
        mockMvc.perform(post("/users/reactivate-user").param("token", token)).andExpect(status().isOk());
    }

    private Counters counters(String postPublicId) {
        Object[] row = (Object[]) entityManager
                .createNativeQuery("select reaction_count, comment_count, view_count,"
                        + " favorite_count, engagement_score from _post where public_id = :publicId")
                .setParameter("publicId", UUID.fromString(postPublicId))
                .getSingleResult();
        return new Counters(
                ((Number) row[0]).intValue(),
                ((Number) row[1]).intValue(),
                ((Number) row[2]).intValue(),
                ((Number) row[3]).intValue(),
                ((Number) row[4]).intValue());
    }

    /** Campo de uma raiz na lista de comentários do post (vazio se a raiz não está na lista). */
    private List<Object> rootField(LoginResult reader, String postId, String rootPublicId, String field)
            throws Exception {
        List<Object> values =
                JsonPath.read(rootsBody(reader, postId), "$.items[?(@.publicId == '" + rootPublicId + "')]." + field);
        return values;
    }

    private boolean rootAuthorIsNull(LoginResult reader, String postId, String rootPublicId) throws Exception {
        List<java.util.Map<String, Object>> items =
                JsonPath.read(rootsBody(reader, postId), "$.items[?(@.publicId == '" + rootPublicId + "')]");
        return items.size() == 1 && items.get(0).get("author") == null;
    }

    private String rootsBody(LoginResult reader, String postId) throws Exception {
        MvcResult result = mockMvc.perform(get("/posts/" + postId + "/comments")
                        .param("limit", "50")
                        .cookie(reader.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsString();
    }
}
