package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Reações em lote (#787): estado desejado por alvo aplicado num
 * passe em conjunto — idempotência, anti-ressurreição pelo carimbo,
 * escada por delta, notificação só do líquido e a sequência de
 * gestos (reagir, trocar, desreagir, reagir) mantendo contador e
 * score a cada passo. Desde a #789 o lote é o único caminho de
 * escrita de reação.
 */
class ReactionBatchIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationRepository notificationRepository;

    private LoginResult author;
    private LoginResult reactor;
    private String postA;
    private String postB;
    private String commentOnA;
    private long authorId;
    private long reactorId;

    @BeforeEach
    void setUp() throws Exception {
        author = registerConfirmAndLogin("loteautor", "loteautor@example.com");
        reactor = registerConfirmAndLogin("lotereator", "lotereator@example.com");
        LoginResult commenter = registerConfirmAndLogin("lotecomentarista", "lotecomentarista@example.com");
        authorId = userRepository.findByUsernameIgnoreCase("loteautor").getId();
        reactorId = userRepository.findByUsernameIgnoreCase("lotereator").getId();
        postA = createPost(author, "Post A do lote");
        postB = createPost(author, "Post B do lote");
        MvcResult comment = mockMvc.perform(post("/posts/" + postA + "/comments")
                        .cookie(commenter.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Comentario do lote\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        commentOnA = JsonPath.read(comment.getResponse().getContentAsString(), "$.publicId");
    }

    private String createPost(LoginResult who, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString().trim();
    }

    private String item(String target, String id, String type, Instant at) {
        return "{\"target\":\"" + target + "\",\"id\":\"" + id + "\",\"type\":"
                + (type == null ? "null" : "\"" + type + "\"")
                + ",\"at\":" + at.toEpochMilli() + "}";
    }

    private MvcResult batch(LoginResult who, String... items) throws Exception {
        String body = "{\"items\":[" + String.join(",", items) + "]}";
        return mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
    }

    private String text(String body, String path) {
        return JsonPath.read(body, path);
    }

    private int num(String body, String path) {
        return JsonPath.read(body, path);
    }

    private boolean bool(String body, String path) {
        return JsonPath.read(body, path);
    }

    private long postInternalId(String publicId) {
        return ((Number) entityManager
                        .createNativeQuery("select id from _post where public_id = :p")
                        .setParameter("p", UUID.fromString(publicId))
                        .getSingleResult())
                .longValue();
    }

    private int postInt(String publicId, String column) {
        return ((Number) entityManager
                        .createNativeQuery("select " + column + " from _post where public_id = :p")
                        .setParameter("p", UUID.fromString(publicId))
                        .getSingleResult())
                .intValue();
    }

    private int commentReactionCount() {
        return ((Number) entityManager
                        .createNativeQuery("select reaction_count from post_comments where public_id = :p")
                        .setParameter("p", UUID.fromString(commentOnA))
                        .getSingleResult())
                .intValue();
    }

    private boolean postViewReacted(String publicId) {
        Number count = (Number) entityManager
                .createNativeQuery("select count(*) from post_view pv join _post p on p.id = pv.post_id"
                        + " where p.public_id = :p and pv.user_id = :u and pv.reacted = true")
                .setParameter("p", UUID.fromString(publicId))
                .setParameter("u", reactorId)
                .getSingleResult();
        return count.longValue() == 1;
    }

    @Test
    void loteNoFormatoDoFrontPersisteReacao() throws Exception {
        // #814: o corpo é montado exatamente como o front monta
        // (raiz "items" de features/engagement/reactions/batch.ts) —
        // o lote aplica e a reação persiste (contador do post).
        String body = "{\"items\":[" + item("POST", postA, "\u2764\uFE0F", Instant.now()) + "]}";
        MvcResult result = mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();

        String response = result.getResponse().getContentAsString();
        assertThat(text(response, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
    }

    @Test
    void loteSemRaizItemsRetorna422() throws Exception {
        // #814: sem a raiz "items" (a raiz antiga "reactions" ou corpo
        // vazio) é divergência de contrato — 422 alto, nunca o 200 com
        // results vazio que escondia a quebra.
        String antiga = "{\"reactions\":[" + item("POST", postA, "\u2764\uFE0F", Instant.now()) + "]}";
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(antiga))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("REACTION_BATCH_INVALID"));
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("REACTION_BATCH_INVALID"));
        assertThat(postInt(postA, "reaction_count")).isEqualTo(0);
    }

    @Test
    void loteMistoAplicaPostEComentario() throws Exception {
        Instant now = Instant.now();
        MvcResult result = batch(
                reactor,
                item("POST", postA, "\u2764\uFE0F", now),
                item("COMMENT", commentOnA, "\uD83D\uDC4F", now.plusMillis(1)),
                item("POST", postB, null, now.plusMillis(2)));

        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(num(body, "$.results[0].reactionCount")).isEqualTo(1);
        assertThat(bool(body, "$.results[0].reactedByMe")).isTrue();
        assertThat(text(body, "$.results[0].type")).isEqualTo("\u2764\uFE0F");
        assertThat(text(body, "$.results[1].status")).isEqualTo("APPLIED");
        assertThat(num(body, "$.results[1].reactionCount")).isEqualTo(1);
        assertThat(bool(body, "$.results[2].reactedByMe")).isFalse();

        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
        // Escada: 3 da reação do reator + 4 do comentário que o
        // setUp fez no post A (soma das contribuições por pessoa).
        assertThat(postInt(postA, "engagement_score")).isEqualTo(7);
        assertThat(postViewReacted(postA)).isTrue();
        assertThat(commentReactionCount()).isEqualTo(1);
    }

    @Test
    void endpointsUnitariosRemovidosRespondem404() throws Exception {
        // #789: a escrita unitária saiu; só o lote escreve reação
        // (a leitura de quem reagiu, GET /posts/{id}/reactions, fica).
        mockMvc.perform(put("/posts/" + postA + "/reactions/me")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/" + postA + "/reactions/me").cookie(reactor.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/posts/" + postA + "/comments/" + commentOnA + "/reactions/me")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"LIKE\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/posts/" + postA + "/comments/" + commentOnA + "/reactions/me")
                        .cookie(reactor.cookie()))
                .andExpect(status().isNotFound());
        assertThat(postInt(postA, "reaction_count")).isEqualTo(0);
        assertThat(commentReactionCount()).isEqualTo(0);
    }

    @Test
    void loteRepetidoEhIdempotente() throws Exception {
        Instant at = Instant.now();
        String[] items = {
            item("POST", postA, "\u2764\uFE0F", at), item("COMMENT", commentOnA, "\uD83D\uDCA1", at.plusMillis(1))
        };
        batch(reactor, items);
        MvcResult second = batch(reactor, items);

        String body = second.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(num(body, "$.results[0].reactionCount")).isEqualTo(1);
        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
        assertThat(postInt(postA, "engagement_score")).isEqualTo(7);
        assertThat(commentReactionCount()).isEqualTo(1);
    }

    @Test
    void itemMaisVelhoQueOCarimboEhIgnorado() throws Exception {
        Instant at = Instant.now();
        batch(reactor, item("POST", postA, "\u2764\uFE0F", at));

        // Remoção com instante anterior ao da ação gravada:
        // ressuscitaria um estado velho — descartada como STALE.
        MvcResult stale = batch(reactor, item("POST", postA, null, at.minusMillis(60_000)));
        String body = stale.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("STALE");

        // Troca com o mesmo instante da ação gravada também é velha.
        MvcResult staleChange = batch(reactor, item("POST", postA, "\uD83D\uDE02", at));
        String changeBody = staleChange.getResponse().getContentAsString();
        assertThat(text(changeBody, "$.results[0].code")).isEqualTo("STALE");

        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
        assertThat(postViewReacted(postA)).isTrue();
    }

    @Test
    void itemExpiradoEhDescartado() throws Exception {
        Instant old = Instant.now().minusSeconds(25 * 3600);
        MvcResult result = batch(reactor, item("POST", postA, "\u2764\uFE0F", old));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("EXPIRED");
        assertThat(postInt(postA, "reaction_count")).isEqualTo(0);
    }

    @Test
    void trocaDeTipoNaoMoveContadorNemScore() throws Exception {
        Instant at = Instant.now();
        batch(reactor, item("POST", postA, "\u2764\uFE0F", at));
        MvcResult changed = batch(reactor, item("POST", postA, "\uD83D\uDC4F", at.plusMillis(5_000)));

        String body = changed.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].type")).isEqualTo("\uD83D\uDC4F");
        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
        // 7 = 3 da reação (troca não move) + 4 do comentário do setUp.
        assertThat(postInt(postA, "engagement_score")).isEqualTo(7);
    }

    @Test
    void alvoInexistenteEhDescartadoSemDerrubarOLote() throws Exception {
        Instant now = Instant.now();
        MvcResult result = batch(
                reactor,
                item("POST", UUID.randomUUID().toString(), "\u2764\uFE0F", now),
                item("POST", postA, "\u2764\uFE0F", now.plusMillis(1)));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("TARGET_NOT_FOUND");
        assertThat(text(body, "$.results[1].status")).isEqualTo("APPLIED");
        assertThat(postInt(postA, "reaction_count")).isEqualTo(1);
    }

    @Test
    void loteAcimaDoTetoEhRejeitado() throws Exception {
        StringBuilder body = new StringBuilder("{\"items\":[");
        Instant now = Instant.now();
        for (int i = 0; i < 51; i++) {
            if (i > 0) body.append(',');
            body.append(item("POST", UUID.randomUUID().toString(), "\u2764\uFE0F", now.plusMillis(i)));
        }
        body.append("]}");
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(reactor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("REACTION_BATCH_INVALID"));
    }

    @Test
    void loteSemEmailConfirmadoEhRecusado() throws Exception {
        registerUser("lotesemconfirmar", "lotesemconfirmar@example.com");
        LoginResult unconfirmed = login("lotesemconfirmar");
        mockMvc.perform(post("/posts/reactions/batch")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[" + item("POST", postA, "\u2764\uFE0F", Instant.now()) + "]}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
    }

    @Test
    void sequenciaDeGestosEmLoteMantemContadorEEscada() throws Exception {
        // Post novo, sem comentário: a escada compara limpa.
        String postC = createPost(author, "Post C da sequencia");
        Instant at = Instant.now();

        // Reagir: contador 1, escada +3.
        batch(reactor, item("POST", postC, "\u2764\uFE0F", at));
        assertThat(postInt(postC, "reaction_count")).isEqualTo(1);
        assertThat(postInt(postC, "engagement_score")).isEqualTo(3);
        assertThat(postViewReacted(postC)).isTrue();

        // Trocar de tipo: contador e score não se movem.
        batch(reactor, item("POST", postC, "\uD83D\uDC4F", at.plusMillis(1_000)));
        assertThat(postInt(postC, "reaction_count")).isEqualTo(1);
        assertThat(postInt(postC, "engagement_score")).isEqualTo(3);

        // Desreagir: contador 0, escada -3.
        batch(reactor, item("POST", postC, null, at.plusMillis(2_000)));
        assertThat(postInt(postC, "reaction_count")).isEqualTo(0);
        assertThat(postInt(postC, "engagement_score")).isEqualTo(0);

        // Reagir de novo: volta ao mesmo estado final da sequência.
        MvcResult last = batch(reactor, item("POST", postC, "\uD83D\uDCA1", at.plusMillis(3_000)));
        assertThat(postInt(postC, "reaction_count")).isEqualTo(1);
        assertThat(postInt(postC, "engagement_score")).isEqualTo(3);
        String body = last.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].type")).isEqualTo("\uD83D\uDCA1");
    }

    @Test
    void notificacaoSoDoLiquidoQueSobreviveuAoLote() throws Exception {
        Instant at = Instant.now();
        // Post A: transição sem -> com (notifica). Post B: reagir e
        // desfazer dentro da mesma janela — o lote só carrega o
        // estado final (sem reação), então nunca existiu e não
        // notifica.
        batch(reactor, item("POST", postA, "\u2764\uFE0F", at));
        batch(
                reactor,
                item("POST", postB, "\u2764\uFE0F", at.plusMillis(1_000)),
                item("POST", postB, null, at.plusMillis(2_000)));

        long postAId = postInternalId(postA);
        long postBId = postInternalId(postB);
        // Listener é AFTER_COMMIT: commita a tx do teste para ele
        // disparar de verdade e limpa tudo depois.
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            var reactions = notificationRepository.findAll().stream()
                    .filter(n -> n.getType() == NotificationType.POST_REACTION)
                    .filter(n -> n.getRecipient().getId() == authorId)
                    .toList();
            assertThat(reactions).hasSize(1);
            assertThat(reactions.get(0).getPost().getId()).isEqualTo(postAId);
            assertThat(reactions.get(0).getActor().getId()).isEqualTo(reactorId);
            assertThat(reactions.stream().noneMatch(n -> n.getPost().getId() == postBId))
                    .isTrue();
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from user_activity").executeUpdate();
            entityManager.createNativeQuery("delete from post_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from comment_reactions").executeUpdate();
            entityManager.createNativeQuery("delete from post_view").executeUpdate();
            entityManager.createNativeQuery("delete from reaction_stamp").executeUpdate();
            entityManager.createNativeQuery("delete from post_comments").executeUpdate();
            entityManager.createNativeQuery("delete from post_image").executeUpdate();
            entityManager.createNativeQuery("delete from _post_categories").executeUpdate();
            entityManager.createNativeQuery("delete from _post").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery(
                            "delete from _user where username in" + " ('loteautor','lotereator','lotecomentarista')")
                    .executeUpdate();
            TestTransaction.flagForCommit();
            TestTransaction.end();
            TestTransaction.start();
        }
    }

    @Test
    void orcamentoDoPasseNaoDependeDoTamanhoDoLote() throws Exception {
        // Lotes de tamanhos bem diferentes, mesmo formato de passe:
        // o custo em statements fica no mesmo patamar. Cada medição
        // usa posts novos, para medir sempre o passe completo
        // (reação nova), nunca o perfil de no-op do lote repetido.
        String[] smallPosts = new String[6];
        for (int i = 0; i < smallPosts.length; i++) smallPosts[i] = createPost(author, "Post orcamento pequeno " + i);
        String[] largePosts = new String[30];
        for (int i = 0; i < largePosts.length; i++) largePosts[i] = createPost(author, "Post orcamento grande " + i);

        long small = Long.MAX_VALUE;
        long large = Long.MAX_VALUE;
        Instant at = Instant.now();
        for (int attempt = 0; attempt < 3; attempt++) {
            small = Math.min(
                    small,
                    statementsOfBatch(
                            item("POST", smallPosts[attempt * 2], "\u2764\uFE0F", at.plusMillis(attempt)),
                            item("POST", smallPosts[attempt * 2 + 1], "\uD83D\uDC4F", at.plusMillis(attempt))));
            String[] big = new String[10];
            for (int i = 0; i < big.length; i++) {
                big[i] = item(
                        "POST", largePosts[attempt * 10 + i], "\u2764\uFE0F", at.plusMillis(100 + attempt * 10 + i));
            }
            large = Math.min(large, statementsOfBatch(big));
        }
        System.out.println("QUERY_BUDGET lote-reacoes pequeno=" + small + " grande=" + large);
        assertThat(large).isLessThanOrEqualTo(small + 6);
        assertThat(large).isLessThanOrEqualTo(48);
    }

    /** Executa o lote contando statements preparados pelo Hibernate. */
    private long statementsOfBatch(String... items) throws Exception {
        String body = "{\"items\":[" + String.join(",", items) + "]}";
        Statistics statistics = entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        try {
            mockMvc.perform(post("/posts/reactions/batch")
                            .cookie(reactor.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isOk());
            return statistics.getPrepareStatementCount();
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
