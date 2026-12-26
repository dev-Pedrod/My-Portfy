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
import java.sql.Timestamp;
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
 * Seguir em lote (#791): estado desejado por pessoa aplicado num
 * passe em conjunto — idempotência, anti-ressurreição pelo
 * carimbo, notificação só do líquido e equivalência com a mesma
 * sequência feita pelos endpoints unitários.
 */
class FollowBatchIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationRepository notificationRepository;

    private LoginResult follower;
    private LoginResult targetA;
    private LoginResult targetB;
    private String alvoA;
    private String alvoB;
    private String alvoC;
    private long followerId;
    private long targetAId;

    @BeforeEach
    void setUp() throws Exception {
        follower = registerConfirmAndLogin("loteseguidor", "loteseguidor@example.com");
        targetA = registerConfirmAndLogin("lotealvoa", "lotealvoa@example.com");
        targetB = registerConfirmAndLogin("lotealvob", "lotealvob@example.com");
        LoginResult targetC = registerConfirmAndLogin("lotealvoc", "lotealvoc@example.com");
        alvoA = targetA.userId();
        alvoB = targetB.userId();
        alvoC = targetC.userId();
        followerId = userRepository.findByUsernameIgnoreCase("loteseguidor").getId();
        targetAId = userRepository.findByUsernameIgnoreCase("lotealvoa").getId();
    }

    private String item(String userId, boolean following, Instant at) {
        return "{\"userId\":\"" + userId + "\",\"following\":" + following + ",\"at\":" + at.toEpochMilli() + "}";
    }

    private MvcResult batch(LoginResult who, String... items) throws Exception {
        String body = "{\"items\":[" + String.join(",", items) + "]}";
        return mockMvc.perform(post("/users/follows/batch")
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

    private long followerCount(String targetPublicId) {
        return ((Number) entityManager
                        .createNativeQuery("select count(*) from user_follow f"
                                + " join _user u on u.id = f.following_id where u.public_id = :p")
                        .setParameter("p", UUID.fromString(targetPublicId))
                        .getSingleResult())
                .longValue();
    }

    private boolean following(String targetPublicId) {
        Number count = (Number) entityManager
                .createNativeQuery("select count(*) from user_follow f"
                        + " join _user u on u.id = f.following_id"
                        + " where u.public_id = :p and f.follower_id = :me")
                .setParameter("p", UUID.fromString(targetPublicId))
                .setParameter("me", followerId)
                .getSingleResult();
        return count.longValue() == 1;
    }

    private long activityCount(String targetPublicId) {
        return ((Number) entityManager
                        .createNativeQuery("select count(*) from user_activity a"
                                + " join _user u on u.id = a.target_user_id"
                                + " where u.public_id = :p and a.actor_id = :me and a.type = 'FOLLOW'")
                        .setParameter("p", UUID.fromString(targetPublicId))
                        .setParameter("me", followerId)
                        .getSingleResult())
                .longValue();
    }

    @Test
    void endpointsUnitariosRemovidosRespondem404() throws Exception {
        // #793: a escrita unitária de seguir saiu; só o lote escreve
        // (as listas GET /users/{username}/followers|following ficam).
        mockMvc.perform(put("/users/lotealvoa/follow").cookie(follower.cookie()))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/users/lotealvoa/follow").cookie(follower.cookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void loteMistoAplicaSeguirEDesseguir() throws Exception {
        Instant now = Instant.now();
        MvcResult result = batch(
                follower,
                item(alvoA, true, now),
                item(alvoB, true, now.plusMillis(1)),
                item(alvoC, false, now.plusMillis(2)));

        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(bool(body, "$.results[0].following")).isTrue();
        assertThat(num(body, "$.results[0].followerCount")).isEqualTo(1);
        assertThat(bool(body, "$.results[1].following")).isTrue();
        assertThat(bool(body, "$.results[2].following")).isFalse();
        assertThat(num(body, "$.results[2].followerCount")).isEqualTo(0);

        assertThat(following(alvoA)).isTrue();
        assertThat(following(alvoB)).isTrue();
        assertThat(followerCount(alvoA)).isEqualTo(1);
        assertThat(activityCount(alvoA)).isEqualTo(1);

        MvcResult unfollow = batch(follower, item(alvoA, false, now.plusSeconds(5)));
        String unfollowBody = unfollow.getResponse().getContentAsString();
        assertThat(bool(unfollowBody, "$.results[0].following")).isFalse();
        assertThat(num(unfollowBody, "$.results[0].followerCount")).isEqualTo(0);
        assertThat(following(alvoA)).isFalse();
        assertThat(activityCount(alvoA)).isEqualTo(0);
    }

    @Test
    void loteRepetidoEhIdempotente() throws Exception {
        Instant at = Instant.now();
        String[] items = {item(alvoA, true, at), item(alvoB, true, at.plusMillis(1))};
        batch(follower, items);
        MvcResult second = batch(follower, items);

        String body = second.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(num(body, "$.results[0].followerCount")).isEqualTo(1);
        assertThat(followerCount(alvoA)).isEqualTo(1);
        assertThat(followerCount(alvoB)).isEqualTo(1);
        assertThat(activityCount(alvoA)).isEqualTo(1);
    }

    @Test
    void seguirEDesseguirNoMesmoLoteColapsaPeloMaiorAt() throws Exception {
        Instant at = Instant.now();
        // O cliente manda os dois gestos da janela: vale o estado
        // final (desseguir), e o seguir intermediário nunca toca
        // o banco.
        MvcResult result = batch(follower, item(alvoA, true, at), item(alvoA, false, at.plusSeconds(1)));
        String body = result.getResponse().getContentAsString();
        assertThat(body).containsOnlyOnce("\"userId\":\"" + alvoA + "\"");
        assertThat(bool(body, "$.results[0].following")).isFalse();
        assertThat(following(alvoA)).isFalse();
        assertThat(followerCount(alvoA)).isEqualTo(0);
        assertThat(activityCount(alvoA)).isEqualTo(0);

        // E o inverso: desseguir velho + seguir novo = seguindo.
        MvcResult reverse = batch(follower, item(alvoB, false, at), item(alvoB, true, at.plusSeconds(1)));
        String reverseBody = reverse.getResponse().getContentAsString();
        assertThat(bool(reverseBody, "$.results[0].following")).isTrue();
        assertThat(following(alvoB)).isTrue();
    }

    @Test
    void itemMaisVelhoQueOCarimboEhIgnorado() throws Exception {
        Instant at = Instant.now();
        batch(follower, item(alvoA, true, at));

        // Desseguir com instante anterior ao da ação gravada:
        // ressuscitaria um estado velho — descartado como STALE.
        MvcResult stale = batch(follower, item(alvoA, false, at.minusSeconds(60)));
        String body = stale.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("STALE");

        // Troca com o mesmo instante da ação gravada também é velha.
        MvcResult staleSame = batch(follower, item(alvoA, false, at));
        assertThat(text(staleSame.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("STALE");
        assertThat(following(alvoA)).isTrue();

        // Desseguir aplicado em lote grava o carimbo: um seguir
        // atrasado, com instante anterior ao do desseguir, não desfaz.
        batch(follower, item(alvoA, false, Instant.now()));
        MvcResult staleAfterUnitary =
                batch(follower, item(alvoA, true, Instant.now().minusSeconds(60)));
        assertThat(text(staleAfterUnitary.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("STALE");
        assertThat(following(alvoA)).isFalse();
    }

    @Test
    void itemExpiradoEhDescartado() throws Exception {
        Instant old = Instant.now().minusSeconds(25 * 3600);
        MvcResult result = batch(follower, item(alvoA, true, old));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("EXPIRED");
        assertThat(following(alvoA)).isFalse();
    }

    @Test
    void instanteInvalidoEhDescartado() throws Exception {
        String negative = "{\"userId\":\"" + alvoA + "\",\"following\":true,\"at\":-1}";
        MvcResult result = batch(follower, negative);
        assertThat(text(result.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("INVALID_TIMESTAMP");

        Instant future = Instant.now().plusSeconds(24 * 3600);
        MvcResult futureResult = batch(follower, item(alvoA, true, future));
        assertThat(text(futureResult.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("INVALID_TIMESTAMP");
        assertThat(following(alvoA)).isFalse();
    }

    @Test
    void alvoInexistenteEhDescartadoSemDerrubarOLote() throws Exception {
        Instant now = Instant.now();
        MvcResult result =
                batch(follower, item(UUID.randomUUID().toString(), true, now), item(alvoA, true, now.plusMillis(1)));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("TARGET_NOT_FOUND");
        assertThat(text(body, "$.results[1].status")).isEqualTo("APPLIED");
        assertThat(following(alvoA)).isTrue();
    }

    @Test
    void autoSeguirEhDescartado() throws Exception {
        MvcResult result = batch(follower, item(follower.userId(), true, Instant.now()));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("SELF_FOLLOW_NOT_ALLOWED");
    }

    @Test
    void contaInativaEhDescartada() throws Exception {
        entityManager
                .createNativeQuery("update _user set disabled_at = :now where username = 'lotealvoc'")
                .setParameter("now", Timestamp.from(Instant.now()))
                .executeUpdate();
        entityManager.flush();
        entityManager.clear();

        MvcResult result = batch(follower, item(alvoC, true, Instant.now()));
        String body = result.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("DISCARDED");
        assertThat(text(body, "$.results[0].code")).isEqualTo("USER_INACTIVE");
        assertThat(followerCount(alvoC)).isEqualTo(0);
    }

    @Test
    void bloqueioESilencioImpedemSeguirMasNaoDesseguir() throws Exception {
        // O alvo bloqueia o seguidor: seguir em lote é descartado.
        mockMvc.perform(put("/users/loteseguidor/block").cookie(targetA.cookie()))
                .andExpect(status().isOk());
        MvcResult blocked = batch(follower, item(alvoA, true, Instant.now()));
        assertThat(text(blocked.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("INTERACTION_NOT_ALLOWED");
        assertThat(following(alvoA)).isFalse();

        // Silenciar o alvo também impede passar a seguir...
        mockMvc.perform(put("/users/lotealvob/mute").cookie(follower.cookie())).andExpect(status().isOk());
        MvcResult muted = batch(follower, item(alvoB, true, Instant.now()));
        assertThat(text(muted.getResponse().getContentAsString(), "$.results[0].code"))
                .isEqualTo("INTERACTION_NOT_ALLOWED");

        // ...mas desseguir nunca é barrado: segue o alvo C, silencia
        // e o desseguir em lote aplica normalmente.
        batch(follower, item(alvoC, true, Instant.now()));
        mockMvc.perform(put("/users/lotealvoc/mute").cookie(follower.cookie())).andExpect(status().isOk());
        MvcResult unfollow = batch(follower, item(alvoC, false, Instant.now().plusSeconds(5)));
        String body = unfollow.getResponse().getContentAsString();
        assertThat(text(body, "$.results[0].status")).isEqualTo("APPLIED");
        assertThat(following(alvoC)).isFalse();
    }

    @Test
    void loteAcimaDoTetoEhRejeitado() throws Exception {
        StringBuilder body = new StringBuilder("{\"items\":[");
        Instant now = Instant.now();
        for (int i = 0; i < 51; i++) {
            if (i > 0) body.append(',');
            body.append(item(UUID.randomUUID().toString(), true, now.plusMillis(i)));
        }
        body.append("]}");
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(follower.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body.toString()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("FOLLOW_BATCH_INVALID"));
    }

    @Test
    void loteSemEmailConfirmadoEhRecusado() throws Exception {
        registerUser("lotesemconfirmar", "lotesemconfirmar@example.com");
        LoginResult unconfirmed = login("lotesemconfirmar");
        mockMvc.perform(post("/users/follows/batch")
                        .cookie(unconfirmed.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[" + item(alvoA, true, Instant.now()) + "]}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"));
    }

    @Test
    void sequenciaEmLoteIgualaSequenciaUnitaria() throws Exception {
        // A sequência seguir/desseguir/seguir em lotes separados
        // no alvo A (os unitários saíram na #793: o lote é o único
        // caminho, e a equivalência agora é entre as duas rodadas).
        Instant base = Instant.now();
        batch(follower, item(alvoA, true, base));
        batch(follower, item(alvoA, false, base.plusSeconds(1)));
        batch(follower, item(alvoA, true, base.plusSeconds(2)));

        // A mesma sequência em lotes no alvo B.
        Instant at = Instant.now();
        batch(follower, item(alvoB, true, at));
        batch(follower, item(alvoB, false, at.plusSeconds(1)));
        batch(follower, item(alvoB, true, at.plusSeconds(2)));

        assertThat(followerCount(alvoB)).isEqualTo(followerCount(alvoA));
        assertThat(followerCount(alvoB)).isEqualTo(1);
        assertThat(following(alvoB)).isEqualTo(following(alvoA));
        assertThat(activityCount(alvoB)).isEqualTo(activityCount(alvoA));
    }

    @Test
    void notificacaoSoDoLiquidoQueSobreviveuAoLote() throws Exception {
        Instant at = Instant.now();
        // Alvo A: transição sem -> seguindo (notifica). Alvo B:
        // seguir e desseguir colapsados no mesmo lote — nunca
        // existiu no servidor e não notifica.
        batch(follower, item(alvoA, true, at));
        batch(follower, item(alvoB, true, at.plusSeconds(1)), item(alvoB, false, at.plusSeconds(2)));

        // Listener é AFTER_COMMIT: commita a tx do teste para ele
        // disparar de verdade e limpa tudo depois.
        TestTransaction.flagForCommit();
        TestTransaction.end();
        try {
            var follows = notificationRepository.findAll().stream()
                    .filter(n -> n.getType() == NotificationType.FOLLOW)
                    .filter(n -> n.getActor().getId() == followerId)
                    .toList();
            assertThat(follows).hasSize(1);
            assertThat(follows.get(0).getRecipient().getId()).isEqualTo(targetAId);
        } finally {
            TestTransaction.start();
            entityManager.createNativeQuery("delete from notifications").executeUpdate();
            entityManager.createNativeQuery("delete from user_activity").executeUpdate();
            entityManager.createNativeQuery("delete from user_follow").executeUpdate();
            entityManager.createNativeQuery("delete from follow_stamp").executeUpdate();
            entityManager.createNativeQuery("delete from user_block").executeUpdate();
            entityManager.createNativeQuery("delete from user_mute").executeUpdate();
            entityManager.createNativeQuery("delete from _confirmation_token").executeUpdate();
            entityManager.createNativeQuery("delete from _user_roles").executeUpdate();
            entityManager
                    .createNativeQuery("delete from _user where username in"
                            + " ('loteseguidor','lotealvoa','lotealvob','lotealvoc')")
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
        // usa alvos novos, para medir sempre o passe completo
        // (follow novo), nunca o perfil de no-op do lote repetido.
        String[] smallTargets = new String[6];
        for (int i = 0; i < smallTargets.length; i++) smallTargets[i] = registerTarget("loteorcpeq" + i);
        String[] largeTargets = new String[30];
        for (int i = 0; i < largeTargets.length; i++) largeTargets[i] = registerTarget("loteorcgr" + i);

        long small = Long.MAX_VALUE;
        long large = Long.MAX_VALUE;
        Instant at = Instant.now();
        for (int attempt = 0; attempt < 3; attempt++) {
            small = Math.min(
                    small,
                    statementsOfBatch(
                            item(smallTargets[attempt * 2], true, at.plusMillis(attempt)),
                            item(smallTargets[attempt * 2 + 1], true, at.plusMillis(attempt))));
            String[] big = new String[10];
            for (int i = 0; i < big.length; i++) {
                big[i] = item(largeTargets[attempt * 10 + i], true, at.plusMillis(100 + attempt * 10 + i));
            }
            large = Math.min(large, statementsOfBatch(big));
        }
        System.out.println("QUERY_BUDGET lote-seguir pequeno=" + small + " grande=" + large);
        assertThat(large).isLessThanOrEqualTo(small + 6);
        assertThat(large).isLessThanOrEqualTo(48);
    }

    /** Alvo do orçamento: usuário registrado (sem login — o lote não exige nada do alvo além de existir). */
    private String registerTarget(String username) throws Exception {
        registerUser(username, username + "@example.com");
        Object publicId = entityManager
                .createNativeQuery("select public_id from _user where username = :u")
                .setParameter("u", username)
                .getSingleResult();
        if (publicId instanceof UUID uuid) return uuid.toString();
        if (publicId instanceof byte[] bytes) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) most = (most << 8) | (bytes[i] & 0xffL);
            for (int i = 8; i < 16; i++) least = (least << 8) | (bytes[i] & 0xffL);
            return new UUID(most, least).toString();
        }
        return String.valueOf(publicId);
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
            mockMvc.perform(post("/users/follows/batch")
                            .cookie(follower.cookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isOk());
            return statistics.getPrepareStatementCount();
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
