package com.myportfy.social.infrastructure;

import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.social.api.response.BlockMuteResponses.BlockMuteUserResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

/**
 * Bloquear/silenciar em SQL nativo por IDs: escrita idempotente sem
 * carregar entidade, listas em projeção DTO keyset sem COUNT.
 *
 * <p>Orçamentos: escrita 1 statement (bloquear: +1 removendo os
 * follows dos dois lados na mesma transação); listas 1 query;
 * checagem de interação 1 query indexada; destinatários de
 * notificação resolvidos em 1 query para o lote inteiro.</p>
 */
@Repository
public class BlockMuteRepository {
    /** UUID nativo: o H2 devolve byte[16] e o Postgres, UUID/String. */
    private static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) {
                most = (most << 8) | (bytes[i] & 0xffL);
            }
            for (int i = 8; i < 16; i++) {
                least = (least << 8) | (bytes[i] & 0xffL);
            }
            return new java.util.UUID(most, least);
        }
        return java.util.UUID.fromString(value.toString());
    }

    @PersistenceContext
    private EntityManager em;

    /** Silencia (ou renova a duração); idempotente por PK. */
    public void upsertMute(long muterId, long mutedId, Instant now, Instant expiresAt) {
        // UPDATE-then-INSERT em vez de ON CONFLICT DO UPDATE: mesmo
        // comportamento no Postgres e no H2 dos testes. O segundo
        // UPDATE cobre a corrida de dois PUTs simultâneos.
        if (updateMute(muterId, mutedId, expiresAt) > 0) {
            return;
        }
        int inserted = em.createNativeQuery("insert into user_mute"
                        + " (muter_id, muted_id, created_at, expires_at)"
                        + " values (:muter, :muted, :now, :expiresAt)"
                        + " on conflict do nothing")
                .setParameter("muter", muterId)
                .setParameter("muted", mutedId)
                .setParameter("now", now)
                .setParameter("expiresAt", expiresAt)
                .executeUpdate();
        if (inserted == 0) {
            updateMute(muterId, mutedId, expiresAt);
        }
    }

    private int updateMute(long muterId, long mutedId, Instant expiresAt) {
        return em.createNativeQuery("update user_mute set expires_at = :expiresAt"
                        + " where muter_id = :muter and muted_id = :muted")
                .setParameter("muter", muterId)
                .setParameter("muted", mutedId)
                .setParameter("expiresAt", expiresAt)
                .executeUpdate();
    }

    public int deleteMute(long muterId, long mutedId) {
        return em.createNativeQuery("delete from user_mute where muter_id = :muter" + " and muted_id = :muted")
                .setParameter("muter", muterId)
                .setParameter("muted", mutedId)
                .executeUpdate();
    }

    /** Bloqueia e remove os follows dos dois lados (mesma transação). */
    public void insertBlock(long blockerId, long blockedId, Instant now) {
        em.createNativeQuery("insert into user_block"
                        + " (blocker_id, blocked_id, created_at)"
                        + " values (:blocker, :blocked, :now)"
                        + " on conflict do nothing")
                .setParameter("blocker", blockerId)
                .setParameter("blocked", blockedId)
                .setParameter("now", now)
                .executeUpdate();
        em.createNativeQuery("delete from user_follow"
                        + " where (follower_id = :blocker"
                        + " and following_id = :blocked)"
                        + " or (follower_id = :blocked"
                        + " and following_id = :blocker)")
                .setParameter("blocker", blockerId)
                .setParameter("blocked", blockedId)
                .executeUpdate();
    }

    public int deleteBlock(long blockerId, long blockedId) {
        return em.createNativeQuery("delete from user_block where blocker_id = :blocker" + " and blocked_id = :blocked")
                .setParameter("blocker", blockerId)
                .setParameter("blocked", blockedId)
                .executeUpdate();
    }

    /** Bloqueio em qualquer direção entre os dois (1 query nas PKs). */
    public boolean blockExistsEitherWay(long userId, long otherId) {
        Number count = (Number) em.createNativeQuery("select count(*) from user_block"
                        + " where (blocker_id = :userId"
                        + " and blocked_id = :otherId)"
                        + " or (blocker_id = :otherId"
                        + " and blocked_id = :userId)")
                .setParameter("userId", userId)
                .setParameter("otherId", otherId)
                .getSingleResult();
        return count.longValue() > 0;
    }

    /**
     * Destinatários que NÃO devem ser notificados de uma ação de
     * {@code actorId}: quem silenciou o ator (silêncio ativo) ou tem
     * bloqueio em qualquer direção com ele. Uma query para o lote
     * inteiro, sem query por destinatário.
     */
    public Set<Long> hiddenRecipients(long actorId, Collection<Long> recipientIds) {
        if (recipientIds == null || recipientIds.isEmpty()) {
            return Set.of();
        }
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select muter_id from user_mute"
                        + " where muted_id = :actor"
                        + " and muter_id in (:recipients)"
                        + " and (expires_at is null"
                        + " or expires_at > now())"
                        + " union"
                        + " select blocked_id from user_block"
                        + " where blocker_id = :actor"
                        + " and blocked_id in (:recipients)"
                        + " union"
                        + " select blocker_id from user_block"
                        + " where blocked_id = :actor"
                        + " and blocker_id in (:recipients)")
                .setParameter("actor", actorId)
                .setParameter("recipients", recipientIds)
                .getResultList();
        return rows.stream().map(row -> ((Number) row).longValue()).collect(Collectors.toSet());
    }

    /** Silenciados ativos de quem olha, recentes primeiro, keyset. */
    public List<BlockMuteUserResponse> muted(long muterId, Instant cursorAt, long cursorId, int limit) {
        return page("user_mute", "muter_id", "muted_id", muterId, cursorAt, cursorId, limit, true);
    }

    /** Bloqueados por quem olha, recentes primeiro, keyset. */
    public List<BlockMuteUserResponse> blocked(long blockerId, Instant cursorAt, long cursorId, int limit) {
        return page("user_block", "blocker_id", "blocked_id", blockerId, cursorAt, cursorId, limit, false);
    }

    private List<BlockMuteUserResponse> page(
            String table,
            String ownerColumn,
            String otherColumn,
            long ownerId,
            Instant cursorAt,
            long cursorId,
            int limit,
            boolean mute) {
        // Subquery pagina os IDs pelo índice (owner, created_at desc,
        // other desc) antes do join de usuário: join só da página.
        String sql = "select u.public_id as user_public_id, u.id as user_id, u.username as user_username,"
                + " u.full_name as user_full_name,"
                + " u.profile_pictureurl as user_profile_pictureurl,"
                + " u.gender as user_gender, u.avatar_choice as user_avatar_choice,"
                + " page.created_at as created_at,"
                + (mute ? " page.expires_at as expires_at" : " cast(null as timestamp with time zone) as expires_at")
                + " from (select " + table + "." + otherColumn + " as other_id,"
                + " " + table + ".created_at"
                + (mute ? ", " + table + ".expires_at" : "")
                + " from " + table
                // Conta desativada fora antes do limit (pagina cheia).
                + " join _user active on active.id = " + table + "."
                + otherColumn + " and active.disabled_at is null"
                + " where " + table + "." + ownerColumn + " = :owner"
                + (mute ? " and (" + table + ".expires_at is null" + " or " + table + ".expires_at > now())" : "")
                + " and (" + table + ".created_at, " + table + "."
                + otherColumn + ") < (:cursorAt, :cursorId)"
                + " order by " + table + ".created_at desc, " + table + "."
                + otherColumn + " desc"
                + " limit :limit) page"
                + " join _user u on u.id = page.other_id"
                + " and u.disabled_at is null"
                + " order by page.created_at desc, page.other_id desc";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("owner", ownerId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        return rows.stream()
                .map(row -> new BlockMuteUserResponse(
                        toUuid(row.get("user_public_id")),
                        ((Number) row.get("user_id")).longValue(),
                        (String) row.get("user_username"),
                        (String) row.get("user_full_name"),
                        (String) row.get("user_profile_pictureurl"),
                        (String) row.get("user_gender"),
                        (String) row.get("user_avatar_choice"),
                        EngagementQueryRepository.toInstant(row.get("created_at")),
                        row.get("expires_at") == null
                                ? null
                                : EngagementQueryRepository.toInstant(row.get("expires_at"))))
                .toList();
    }
}
