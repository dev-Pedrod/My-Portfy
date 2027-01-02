package com.myportfy.social.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.stereotype.Repository;

/**
 * Passe em conjunto do seguir em lote (#791): resolução dos alvos,
 * bloqueios/silêncios, carimbos anti-ressurreição e a aplicação do
 * diff — inserts/deletes por conjunto via {@code IN} e {@code CASE}
 * parametrizado, nunca save por item. O número de statements não
 * depende do tamanho do lote (teto de 50 itens, validado no caso de
 * uso). Espelha o ReactionBatchRepository das reações (#787).
 */
@Repository
public class FollowBatchRepository {

    @PersistenceContext
    private EntityManager em;

    /** Alvo resolvido pelo publicId: id interno e se a conta está desativada. */
    public record UserTarget(long id, boolean disabled) {}

    public Map<UUID, UserTarget> findUsers(Collection<UUID> publicIds) {
        Map<UUID, UserTarget> found = new HashMap<>();
        if (publicIds.isEmpty()) return found;
        List<?> rows = em.createNativeQuery("select id, public_id, disabled_at from _user" + " where public_id in :ids")
                .setParameter("ids", publicIds)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(toUuid(row[1]), new UserTarget(((Number) row[0]).longValue(), row[2] != null));
        }
        return found;
    }

    /** Dentre os alvos dados, os que têm bloqueio com a pessoa em qualquer direção. */
    public Set<Long> blockedAmong(long userId, Collection<Long> otherIds) {
        if (otherIds.isEmpty()) return Set.of();
        List<?> rows = em.createNativeQuery("select blocked_id from user_block"
                        + " where blocker_id = :me and blocked_id in :others"
                        + " union select blocker_id from user_block"
                        + " where blocked_id = :me and blocker_id in :others")
                .setParameter("me", userId)
                .setParameter("others", otherIds)
                .getResultList();
        Set<Long> blocked = new TreeSet<>();
        for (Object row : rows) blocked.add(((Number) row).longValue());
        return blocked;
    }

    /** Dentre os alvos dados, os que a pessoa silenciou (silêncio ativo, não expirado). */
    public Set<Long> mutedByMe(long userId, Collection<Long> otherIds) {
        if (otherIds.isEmpty()) return Set.of();
        List<?> rows = em.createNativeQuery("select muted_id from user_mute"
                        + " where muter_id = :me and muted_id in :others"
                        + " and (expires_at is null or expires_at > now())")
                .setParameter("me", userId)
                .setParameter("others", otherIds)
                .getResultList();
        Set<Long> muted = new TreeSet<>();
        for (Object row : rows) muted.add(((Number) row).longValue());
        return muted;
    }

    /** Dentre os alvos dados, os que a pessoa já segue hoje. */
    public Set<Long> followingAmong(long followerId, Collection<Long> targetIds) {
        if (targetIds.isEmpty()) return Set.of();
        List<?> rows = em.createNativeQuery(
                        "select following_id from user_follow" + " where follower_id = :me and following_id in :ids")
                .setParameter("me", followerId)
                .setParameter("ids", targetIds)
                .getResultList();
        Set<Long> following = new TreeSet<>();
        for (Object row : rows) following.add(((Number) row).longValue());
        return following;
    }

    /** Carimbos atuais dos pares do lote (ausência = nenhuma ação registrada). */
    public Map<Long, Instant> stamps(long followerId, Collection<Long> targetIds) {
        Map<Long, Instant> found = new HashMap<>();
        if (targetIds.isEmpty()) return found;
        List<?> rows = em.createNativeQuery("select following_id, acted_at from follow_stamp"
                        + " where follower_id = :me and following_id in :ids")
                .setParameter("me", followerId)
                .setParameter("ids", targetIds)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(((Number) row[0]).longValue(), toInstant(row[1]));
        }
        return found;
    }

    /**
     * Trava as linhas dos usuários alvo, em ordem de id: serializa
     * o passe com os endpoints unitários e entre lotes concorrentes
     * da mesma pessoa, sem deadlock.
     */
    public void lockUsers(Collection<Long> userIds) {
        if (userIds.isEmpty()) return;
        em.createNativeQuery("select id from _user where id in :ids order by id for update")
                .setParameter("ids", userIds)
                .getResultList();
    }

    /** Insere as relações novas (uma por par; conflito é no-op). */
    public void insertFollows(long followerId, Collection<Long> targetIds, Instant now) {
        if (targetIds.isEmpty()) return;
        em.createNativeQuery("insert into user_follow (follower_id, following_id, created_at)"
                        + " select :me, u.id, :now from _user u where u.id in :ids"
                        + " on conflict do nothing")
                .setParameter("me", followerId)
                .setParameter("now", now)
                .setParameter("ids", targetIds)
                .executeUpdate();
    }

    /** Remove as relações que deixaram de existir no estado desejado. */
    public void deleteFollows(long followerId, Collection<Long> targetIds) {
        if (targetIds.isEmpty()) return;
        em.createNativeQuery("delete from user_follow where follower_id = :me and following_id in :ids")
                .setParameter("me", followerId)
                .setParameter("ids", targetIds)
                .executeUpdate();
    }

    /**
     * Grava os carimbos dos itens aplicados: insere os que faltam e
     * levanta os existentes — o carimbo nunca anda para trás.
     */
    public void upsertStamps(long followerId, Map<Long, Instant> actedAtByTarget) {
        if (actedAtByTarget.isEmpty()) return;
        CaseSql cases = CaseSql.ofCast("u.id", actedAtByTarget, at -> Timestamp.from(at), "timestamp");
        Query insert = em.createNativeQuery("insert into follow_stamp (follower_id, following_id, acted_at)"
                        + " select :me, u.id, " + cases.expression
                        + " from _user u where u.id in :ids on conflict do nothing")
                .setParameter("me", followerId)
                .setParameter("ids", List.copyOf(actedAtByTarget.keySet()));
        cases.bind(insert);
        insert.executeUpdate();

        CaseSql byTarget = CaseSql.ofCast("following_id", actedAtByTarget, at -> Timestamp.from(at), "timestamp");
        Query update = em.createNativeQuery("update follow_stamp set acted_at = " + byTarget.expression
                        + " where follower_id = :me and following_id in :ids"
                        + " and acted_at < " + byTarget.expression)
                .setParameter("me", followerId)
                .setParameter("ids", List.copyOf(actedAtByTarget.keySet()));
        byTarget.bind(update);
        update.executeUpdate();
    }

    /** Contadores autoritativos dos alvos (seguidores), para o resumo por item da resposta. */
    public Map<Long, Long> followerCounts(Collection<Long> targetIds) {
        Map<Long, Long> found = new HashMap<>();
        if (targetIds.isEmpty()) return found;
        List<?> rows = em.createNativeQuery("select f.following_id, count(*) from user_follow f"
                        + " join _user fu on fu.id = f.follower_id and fu.disabled_at is null"
                        + " where f.following_id in :ids group by f.following_id")
                .setParameter("ids", targetIds)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return found;
    }

    /**
     * {@code CASE <coluna> WHEN :k0 THEN :v0 ... END} parametrizado
     * com cast explícito de cada valor: dentro de um CASE o Postgres
     * não infere o tipo do parâmetro pelo contexto e o recebe como
     * text — contra uma coluna timestamp isso é erro 42804 (o H2
     * coage em silêncio). Mesmo desenho do ReactionBatchRepository
     * (regressão da #787).
     */
    private static final class CaseSql {
        private final String expression;
        private final Map<String, Object> bindings = new LinkedHashMap<>();

        private CaseSql(String column, Map<Long, ?> valuesById, Function<Object, Object> convert, String cast) {
            StringBuilder sql = new StringBuilder("case ").append(column);
            int i = 0;
            for (Map.Entry<Long, ?> entry : valuesById.entrySet()) {
                sql.append(" when :k").append(i).append(" then cast(");
                sql.append(":v").append(i);
                sql.append(" as ").append(cast).append(")");
                bindings.put("k" + i, entry.getKey());
                bindings.put("v" + i, convert.apply(entry.getValue()));
                i++;
            }
            expression = sql.append(" end").toString();
        }

        @SuppressWarnings("unchecked")
        static <V> CaseSql ofCast(String column, Map<Long, V> valuesById, Function<V, Object> convert, String cast) {
            return new CaseSql(column, valuesById, value -> convert.apply((V) value), cast);
        }

        void bind(Query query) {
            bindings.forEach(query::setParameter);
        }
    }

    private static UUID toUuid(Object value) {
        if (value == null) return null;
        if (value instanceof UUID uuid) return uuid;
        if (value instanceof byte[] bytes && bytes.length == 16) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) most = (most << 8) | (bytes[i] & 0xffL);
            for (int i = 8; i < 16; i++) least = (least << 8) | (bytes[i] & 0xffL);
            return new UUID(most, least);
        }
        return UUID.fromString(String.valueOf(value));
    }

    private static Instant toInstant(Object value) {
        if (value == null) return null;
        if (value instanceof Instant instant) return instant;
        if (value instanceof Timestamp timestamp) return timestamp.toInstant();
        if (value instanceof LocalDateTime dateTime) return dateTime.toInstant(java.time.ZoneOffset.UTC);
        if (value instanceof OffsetDateTime offset) return offset.toInstant();
        if (value instanceof java.util.Date date) return date.toInstant();
        return null;
    }
}
