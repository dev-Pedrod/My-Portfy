package com.myportfy.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Regressão da #832: as leituras que já escondiam a conta desativada
 * faziam isso de forma inconsistente. (1) A lista de quem reagiu
 * filtrava o desativado em Java DEPOIS do limit do SQL — a página
 * encolhia e o cursor perdia reações ativas; o filtro tem que ser no
 * SQL, antes do limit (régua da #802). (2) O selo de notificações não
 * lidas, a visibilidade e o marcar-todas não aplicavam o filtro de
 * ator desativado que a lista aplica — a notificação sumia da lista
 * mas seguia contando no selo e fora do alcance do marcar-todas.
 */
class DisabledActorReadsIntegrationTest extends IntegrationTestSupport {

    @Test
    void quemReagiuPaginaCompletaComDesativadoEntreOsRecentes() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c832autor", "c832autor@example.com");
        LoginResult um = registerConfirmAndLogin("c832um", "c832um@example.com");
        LoginResult dois = registerConfirmAndLogin("c832dois", "c832dois@example.com");
        LoginResult tres = registerConfirmAndLogin("c832tres", "c832tres@example.com");
        LoginResult fantasma = registerConfirmAndLogin("c832fantasma", "c832fantasma@example.com");
        String postId = createPost(autor);

        reactToPostViaBatch(um, postId, "\u2764\uFE0F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        reactToPostViaBatch(dois, postId, "\uD83D\uDC4F")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        reactToPostViaBatch(tres, postId, "\uD83D\uDCA1")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
        reactToPostViaBatch(fantasma, postId, "\uD83D\uDE02")
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));

        // Ordem determinística (desc): o fantasma é o reagente mais recente.
        long postInternalId = internalPostId(postId);
        Instant base = Instant.now().minusSeconds(3600);
        fixReactionInstant(postInternalId, internalUserId("c832um"), base.plusSeconds(10));
        fixReactionInstant(postInternalId, internalUserId("c832dois"), base.plusSeconds(20));
        fixReactionInstant(postInternalId, internalUserId("c832tres"), base.plusSeconds(30));
        fixReactionInstant(postInternalId, internalUserId("c832fantasma"), base.plusSeconds(40));

        // Antes de desativar: a primeira página é fantasma + tres, com cursor.
        MvcResult antes = reactionsPage(autor, postId, null);
        assertEquals(List.of("c832fantasma", "c832tres"), usernames(antes));
        assertNotNull(nextCursor(antes));

        mockMvc.perform(delete("/users/" + fantasma.userId()).cookie(fantasma.cookie()))
                .andExpect(status().isNoContent());

        // A página de tamanho 2 não encolhe com a linha do desativado:
        // tres + dois, e o cursor ainda enxerga o um na página seguinte.
        MvcResult pagina1 = reactionsPage(autor, postId, null);
        assertEquals(List.of("c832tres", "c832dois"), usernames(pagina1));
        String cursor = nextCursor(pagina1);
        assertNotNull(cursor);

        MvcResult pagina2 = reactionsPage(autor, postId, cursor);
        assertEquals(List.of("c832um"), usernames(pagina2));
        assertNull(nextCursor(pagina2));
    }

    @Test
    void seloDeNaoLidasIgnoraNotificacaoDeAtorDesativado() throws Exception {
        LoginResult destino = registerConfirmAndLogin("c832destino", "c832destino@example.com");
        LoginResult ativo = registerConfirmAndLogin("c832ativo", "c832ativo@example.com");
        LoginResult fantasma = registerConfirmAndLogin("c832some", "c832some@example.com");
        String postId = createPost(destino);
        long postInternalId = internalPostId(postId);
        long destinoId = internalUserId("c832destino");

        UUID doAtivo = UUID.randomUUID();
        UUID doFantasma = UUID.randomUUID();
        Instant base = Instant.now().minusSeconds(3600);
        insertNotification(destinoId, internalUserId("c832ativo"), postInternalId, doAtivo, base.plusSeconds(10));
        insertNotification(destinoId, internalUserId("c832some"), postInternalId, doFantasma, base.plusSeconds(20));

        // Antes de desativar: lista e selo concordam em 2.
        mockMvc.perform(get("/notifications").cookie(destino.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2));
        mockMvc.perform(get("/notifications/unread-count").cookie(destino.cookie()))
                .andExpect(jsonPath("$.unread").value(2));

        mockMvc.perform(delete("/users/" + fantasma.userId()).cookie(fantasma.cookie()))
                .andExpect(status().isNoContent());

        // A lista já escondia o ator desativado; o selo tem que concordar.
        mockMvc.perform(get("/notifications").cookie(destino.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].actor.username").value("c832ativo"));
        mockMvc.perform(get("/notifications/unread-count").cookie(destino.cookie()))
                .andExpect(jsonPath("$.unread").value(1));

        // Marcar a do fantasma pelo id: invisível, como se não existisse.
        mockMvc.perform(post("/notifications/" + doFantasma + "/read").cookie(destino.cookie()))
                .andExpect(status().isNotFound());

        // O marcar-todas alcança exatamente as visíveis: o selo zera.
        mockMvc.perform(post("/notifications/read-all").cookie(destino.cookie()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/notifications/unread-count").cookie(destino.cookie()))
                .andExpect(jsonPath("$.unread").value(0));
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

    private MvcResult reactionsPage(LoginResult viewer, String postId, String cursor) throws Exception {
        var request = get("/posts/" + postId + "/reactions").param("limit", "2").cookie(viewer.cookie());
        if (cursor != null) {
            request = get("/posts/" + postId + "/reactions")
                    .param("limit", "2")
                    .param("cursor", cursor)
                    .cookie(viewer.cookie());
        }
        return mockMvc.perform(request).andExpect(status().isOk()).andReturn();
    }

    private List<String> usernames(MvcResult page) throws Exception {
        return JsonPath.read(page.getResponse().getContentAsString(), "$.items[*].user.username");
    }

    private String nextCursor(MvcResult page) throws Exception {
        return JsonPath.read(page.getResponse().getContentAsString(), "$.nextCursor");
    }

    private long internalUserId(String username) {
        return userRepository.findByUsernameIgnoreCase(username).getId();
    }

    private long internalPostId(String postPublicId) {
        Number id = (Number) entityManager
                .createNativeQuery("select id from _post where public_id = :publicId")
                .setParameter("publicId", UUID.fromString(postPublicId))
                .getSingleResult();
        return id.longValue();
    }

    private void fixReactionInstant(long postId, long userId, Instant at) {
        entityManager
                .createNativeQuery(
                        "update post_reactions set created_at = :at where post_id = :postId and user_id = :userId")
                .setParameter("at", at)
                .setParameter("postId", postId)
                .setParameter("userId", userId)
                .executeUpdate();
    }

    private void insertNotification(long recipientId, long actorId, long postId, UUID publicId, Instant at) {
        entityManager
                .createNativeQuery("insert into notifications"
                        + " (recipient_id, actor_id, type, post_id, public_id, actor_count, created_at)"
                        + " values (:recipientId, :actorId, 'POST_REACTION', :postId, :publicId, 1, :at)")
                .setParameter("recipientId", recipientId)
                .setParameter("actorId", actorId)
                .setParameter("postId", postId)
                .setParameter("publicId", publicId)
                .setParameter("at", at)
                .executeUpdate();
    }
}
