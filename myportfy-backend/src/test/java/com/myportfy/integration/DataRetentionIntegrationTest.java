package com.myportfy.integration;

import com.myportfy.identity.application.DataRetentionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;

/** Retenção LGPD (#307): prazos da matriz em docs/data-retention.md. */
class DataRetentionIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private DataRetentionService retention;

    private long userId(String username) {
        return userRepository.findByUsernameIgnoreCase(username).getId();
    }

    private void nativeUpdate(String sql, Object... params) {
        var query = entityManager.createNativeQuery(sql);
        for (int i = 0; i < params.length; i++) {
            query.setParameter(i + 1, params[i]);
        }
        query.executeUpdate();
    }

    private long count(String sql, Object... params) {
        var query = entityManager.createNativeQuery(sql);
        for (int i = 0; i < params.length; i++) {
            query.setParameter(i + 1, params[i]);
        }
        return ((Number) query.getSingleResult()).longValue();
    }

    @Test
    void expurgoAnonimizaContaExcluidaEApagaDadosVencidos()
            throws Exception {
        registerUser("retentiongone", "retentiongone@example.com");
        confirmAccount("retentiongone");
        registerUser("retentionstay", "retentionstay@example.com");
        confirmAccount("retentionstay");
        long goneId = userId("retentiongone");
        long stayId = userId("retentionstay");
        Instant now = Instant.now();

        // Conta excluída há 31 dias; a outra, ativa.
        nativeUpdate("update _user set disabled_at = ?1 where id = ?2",
                java.sql.Timestamp.from(now.minus(31, ChronoUnit.DAYS)),
                goneId);
        nativeUpdate("insert into _post (title, content, user_id, comment_count, reaction_count)"
                + " values ('post retencao', 'conteudo', ?1, 0, 0)", stayId);
        // Notificação velha para quem fica.
        nativeUpdate("insert into notifications"
                        + " (recipient_id, actor_id, type, post_id, actor_count,"
                        + " created_at) values (?1, ?2, 'POST_REACTION',"
                        + " (select max(id) from _post), 1, ?3)",
                stayId, goneId,
                java.sql.Timestamp.from(now.minus(181, ChronoUnit.DAYS)));
        // Token de confirmação vencido há muito.
        nativeUpdate("update _confirmation_token set expires_at = ?1"
                        + " where _user_id = ?2",
                java.sql.Timestamp.from(now.minus(31, ChronoUnit.DAYS)),
                stayId);
        entityManager.flush();
        entityManager.clear();

        var result = retention.purge(now);

        assertThat(result.anonymizedUsers()).isEqualTo(1);
        assertThat(result.notifications()).isGreaterThanOrEqualTo(1);
        assertThat(result.tokens()).isGreaterThanOrEqualTo(1);
        entityManager.clear();
        assertThat(count("select count(*) from _user where id = ?1"
                + " and username = ?2 and email like 'deleted-%'",
                goneId, "deleted-" + goneId)).isEqualTo(1);
        assertThat(count("select count(*) from _user where id = ?1"
                + " and username = 'retentionstay'", stayId)).isEqualTo(1);
        assertThat(count("select count(*) from _user_roles"
                + " where _user_id = ?1", goneId)).isZero();
        assertThat(count("select count(*) from notifications"
                + " where recipient_id = ?1", stayId)).isZero();
        // Idempotente: segunda rodada não anonimiza de novo.
        assertThat(retention.purge(now).anonymizedUsers()).isZero();
    }

    @Test
    void duasExclusoesSeguidasNaoColidemNoUsernameAnonimizado()
            throws Exception {
        registerUser("purgeone", "purgeone@example.com");
        confirmAccount("purgeone");
        registerUser("purgetwo", "purgetwo@example.com");
        confirmAccount("purgetwo");
        long oneId = userId("purgeone");
        long twoId = userId("purgetwo");
        Instant now = Instant.now();
        nativeUpdate("update _user set disabled_at = ?1"
                        + " where id in (?2, ?3)",
                java.sql.Timestamp.from(now.minus(31, ChronoUnit.DAYS)),
                oneId, twoId);
        entityManager.flush();
        entityManager.clear();

        assertThat(retention.purge(now).anonymizedUsers()).isEqualTo(2);
        entityManager.clear();
        // Username anonimizado é único por conta (deleted-<id>):
        // a segunda exclusão não colide com a primeira.
        assertThat(count("select count(*) from _user"
                + " where username in (?1, ?2)",
                "deleted-" + oneId, "deleted-" + twoId)).isEqualTo(2);
        assertThat(count("select count(*) from _user where id in (?1, ?2)"
                        + " and (full_name <> 'Usuário excluído'"
                        + " or birth_date is not null or gender is not null"
                        + " or profile_pictureurl is not null)",
                oneId, twoId)).isZero();
        // Reexecução após o purge não quebra nem reanonimiza.
        assertThat(retention.purge(now).anonymizedUsers()).isZero();
    }
}
