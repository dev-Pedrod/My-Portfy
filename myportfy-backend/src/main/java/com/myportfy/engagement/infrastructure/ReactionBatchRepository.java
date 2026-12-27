package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.engagement.domain.ReactionEmoji;
import com.myportfy.engagement.domain.ReactionTarget;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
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
 * Passe em conjunto das reações em lote (#787): resolução dos alvos,
 * bloqueios, carimbos anti-ressurreição e a aplicação do diff —
 * inserts/updates/deletes por conjunto via {@code IN} e {@code CASE}
 * parametrizado, nunca save por item. O número de statements não
 * depende do tamanho do lote (teto de 50 itens, validado no caso de
 * uso). Tabelas de outros módulos ({@code _post}, {@code user_block})
 * são acessadas por SQL nativo, sem import de infraestrutura alheia —
 * o mesmo padrão de {@code PostViewRepository}.
 */
@Repository
public class ReactionBatchRepository {

    @PersistenceContext
    private EntityManager em;

    /** Alvo post resolvido pelo publicId: id interno, autor e ocultação. */
    public record PostTarget(long id, long authorId, Instant hiddenAt) {}

    /** Alvo comentário resolvido, com o post pai e a ocultação dele. */
    public record CommentTarget(
            long id,
            long postId,
            long authorId,
            Instant hiddenAt,
            Instant deletedAt,
            long postAuthorId,
            Instant postHiddenAt) {}

    /** Chave do carimbo anti-ressurreição de um alvo. */
    public record StampKey(ReactionTarget target, long targetId) {}

    public Map<UUID, PostTarget> findPosts(Collection<UUID> publicIds) {
        Map<UUID, PostTarget> found = new HashMap<>();
        if (publicIds.isEmpty()) return found;
        List<?> rows = em.createNativeQuery(
                        "select id, public_id, user_id, hidden_at from _post" + " where public_id in :ids")
                .setParameter("ids", publicIds)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(
                    toUuid(row[1]),
                    new PostTarget(((Number) row[0]).longValue(), ((Number) row[2]).longValue(), toInstant(row[3])));
        }
        return found;
    }

    public Map<UUID, CommentTarget> findComments(Collection<UUID> publicIds) {
        Map<UUID, CommentTarget> found = new HashMap<>();
        if (publicIds.isEmpty()) return found;
        List<?> rows = em.createNativeQuery("select c.id, c.public_id, c.post_id, c.author_id,"
                        + " c.hidden_at, c.deleted_at, p.user_id, p.hidden_at"
                        + " from post_comments c join _post p on p.id = c.post_id"
                        + " where c.public_id in :ids")
                .setParameter("ids", publicIds)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(
                    toUuid(row[1]),
                    new CommentTarget(
                            ((Number) row[0]).longValue(),
                            ((Number) row[2]).longValue(),
                            ((Number) row[3]).longValue(),
                            toInstant(row[4]),
                            toInstant(row[5]),
                            ((Number) row[6]).longValue(),
                            toInstant(row[7])));
        }
        return found;
    }

    /** Dentre os autores dados, os que têm bloqueio com a pessoa em qualquer direção. */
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

    /** Carimbos atuais dos alvos do lote (ausência = nenhuma ação registrada). */
    public Map<StampKey, Instant> stamps(long userId, Collection<Long> postIds, Collection<Long> commentIds) {
        Map<StampKey, Instant> found = new HashMap<>();
        if (!postIds.isEmpty()) readStamps(userId, ReactionTarget.POST, postIds, found);
        if (!commentIds.isEmpty()) readStamps(userId, ReactionTarget.COMMENT, commentIds, found);
        return found;
    }

    private void readStamps(long userId, ReactionTarget target, Collection<Long> ids, Map<StampKey, Instant> out) {
        List<?> rows = em.createNativeQuery("select target_id, acted_at from reaction_stamp"
                        + " where user_id = :me and target_kind = :kind and target_id in :ids")
                .setParameter("me", userId)
                .setParameter("kind", target.name())
                .setParameter("ids", ids)
                .getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            out.put(new StampKey(target, ((Number) row[0]).longValue()), toInstant(row[1]));
        }
    }

    /**
     * Trava as linhas dos posts do lote, em ordem de id: serializa o
     * passe entre lotes concorrentes da mesma pessoa, sem deadlock.
     */
    public void lockPosts(Collection<Long> postIds) {
        if (postIds.isEmpty()) return;
        em.createNativeQuery("select id from _post where id in :ids order by id for update")
                .setParameter("ids", postIds)
                .getResultList();
    }

    public void lockComments(Collection<Long> commentIds) {
        if (commentIds.isEmpty()) return;
        em.createNativeQuery("select id from post_comments where id in :ids order by id for update")
                .setParameter("ids", commentIds)
                .getResultList();
    }

    /** Insere as reações novas de post (uma por pessoa/post; conflito é no-op). */
    public void insertPostReactions(long userId, Map<Long, ReactionEmoji> typeByPost, Instant now) {
        if (typeByPost.isEmpty()) return;
        CaseSql cases = CaseSql.of("p.id", typeByPost, emoji -> emoji.value());
        Query query = em.createNativeQuery("insert into post_reactions (post_id, user_id, type, created_at)"
                        + " select p.id, :me, " + cases.expression + ", :now"
                        + " from _post p where p.id in :ids on conflict do nothing")
                .setParameter("me", userId)
                .setParameter("now", Timestamp.from(now))
                .setParameter("ids", List.copyOf(typeByPost.keySet()));
        cases.bind(query);
        query.executeUpdate();
    }

    /** Troca o tipo das reações de post que já existiam. */
    public void changePostReactionEmojis(long userId, Map<Long, ReactionEmoji> typeByPost) {
        if (typeByPost.isEmpty()) return;
        CaseSql cases = CaseSql.of("post_id", typeByPost, emoji -> emoji.value());
        Query query = em.createNativeQuery("update post_reactions set type = " + cases.expression
                        + " where user_id = :me and post_id in :ids")
                .setParameter("me", userId)
                .setParameter("ids", List.copyOf(typeByPost.keySet()));
        cases.bind(query);
        query.executeUpdate();
    }

    public void deletePostReactions(long userId, Collection<Long> postIds) {
        if (postIds.isEmpty()) return;
        em.createNativeQuery("delete from post_reactions where user_id = :me and post_id in :ids")
                .setParameter("me", userId)
                .setParameter("ids", postIds)
                .executeUpdate();
    }

    /** Insere as reações novas de comentário (conflito é no-op). */
    public void insertCommentReactions(long userId, Map<Long, ReactionEmoji> typeByComment, Instant now) {
        if (typeByComment.isEmpty()) return;
        CaseSql cases = CaseSql.of("c.id", typeByComment, emoji -> emoji.value());
        Query query = em.createNativeQuery("insert into comment_reactions (comment_id, user_id, type, created_at)"
                        + " select c.id, :me, " + cases.expression + ", :now"
                        + " from post_comments c where c.id in :ids on conflict do nothing")
                .setParameter("me", userId)
                .setParameter("now", Timestamp.from(now))
                .setParameter("ids", List.copyOf(typeByComment.keySet()));
        cases.bind(query);
        query.executeUpdate();
    }

    /** Troca o tipo das reações de comentário que já existiam. */
    public void changeCommentReactionEmojis(long userId, Map<Long, ReactionEmoji> typeByComment) {
        if (typeByComment.isEmpty()) return;
        CaseSql cases = CaseSql.of("comment_id", typeByComment, emoji -> emoji.value());
        Query query = em.createNativeQuery("update comment_reactions set type = " + cases.expression
                        + " where user_id = :me and comment_id in :ids")
                .setParameter("me", userId)
                .setParameter("ids", List.copyOf(typeByComment.keySet()));
        cases.bind(query);
        query.executeUpdate();
    }

    public void deleteCommentReactions(long userId, Collection<Long> commentIds) {
        if (commentIds.isEmpty()) return;
        em.createNativeQuery("delete from comment_reactions where user_id = :me and comment_id in :ids")
                .setParameter("me", userId)
                .setParameter("ids", commentIds)
                .executeUpdate();
    }

    /** Delta do contador desnormalizado do post, com trava de não negativar. */
    public void addPostReactionCounts(Collection<Long> postIds, int delta) {
        if (postIds.isEmpty() || delta == 0) return;
        em.createNativeQuery("update _post set reaction_count = reaction_count + :delta"
                        + " where id in :ids and reaction_count + :delta >= 0")
                .setParameter("delta", delta)
                .setParameter("ids", postIds)
                .executeUpdate();
    }

    /** Delta do contador desnormalizado do comentário, com trava de não negativar. */
    public void addCommentReactionCounts(Collection<Long> commentIds, int delta) {
        if (commentIds.isEmpty() || delta == 0) return;
        em.createNativeQuery("update post_comments set reaction_count = reaction_count + :delta"
                        + " where id in :ids and reaction_count + :delta >= 0")
                .setParameter("delta", delta)
                .setParameter("ids", commentIds)
                .executeUpdate();
    }

    /**
     * Grava os carimbos dos itens aplicados: insere os que faltam e
     * levanta os existentes — o carimbo nunca anda para trás.
     */
    public void upsertStamps(long userId, ReactionTarget target, Map<Long, Instant> actedAtByTarget) {
        if (actedAtByTarget.isEmpty()) return;
        String table = target == ReactionTarget.POST ? "_post" : "post_comments";
        CaseSql cases = CaseSql.ofCast("t.id", actedAtByTarget, at -> Timestamp.from(at), "timestamp");
        Query insert = em.createNativeQuery("insert into reaction_stamp (user_id, target_kind, target_id, acted_at)"
                        + " select :me, :kind, t.id, " + cases.expression
                        + " from " + table + " t where t.id in :ids on conflict do nothing")
                .setParameter("me", userId)
                .setParameter("kind", target.name())
                .setParameter("ids", List.copyOf(actedAtByTarget.keySet()));
        cases.bind(insert);
        insert.executeUpdate();

        CaseSql byTarget = CaseSql.ofCast("target_id", actedAtByTarget, at -> Timestamp.from(at), "timestamp");
        Query update = em.createNativeQuery("update reaction_stamp set acted_at = " + byTarget.expression
                        + " where user_id = :me and target_kind = :kind and target_id in :ids"
                        + " and acted_at < " + byTarget.expression)
                .setParameter("me", userId)
                .setParameter("kind", target.name())
                .setParameter("ids", List.copyOf(actedAtByTarget.keySet()));
        byTarget.bind(update);
        update.executeUpdate();
    }

    /** Contadores autoritativos dos posts, para o resumo por item da resposta. */
    public Map<Long, Integer> postCounts(Collection<Long> postIds) {
        return counts("select id, reaction_count from _post where id in :ids", postIds);
    }

    public Map<Long, Integer> commentCounts(Collection<Long> commentIds) {
        return counts("select id, reaction_count from post_comments where id in :ids", commentIds);
    }

    private Map<Long, Integer> counts(String sql, Collection<Long> ids) {
        Map<Long, Integer> found = new HashMap<>();
        if (ids.isEmpty()) return found;
        List<?> rows = em.createNativeQuery(sql).setParameter("ids", ids).getResultList();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            found.put(((Number) row[0]).longValue(), ((Number) row[1]).intValue());
        }
        return found;
    }

    /**
     * Resumo agrupado por post (usuários ativos), para o resumo
     * autoritativo: emoji + quantas pessoas reagiram com ele, numa
     * query agrupada só. Reação de conta desativada não acende grupo
     * (#833): a linha segue gravada, mas o resumo concorda com as
     * projeções de leitura, que a ignoram até a reativação.
     */
    public Map<Long, List<ReactionSummary>> postSummary(Collection<Long> postIds) {
        return summary(
                "select post_id, type, count(*) from post_reactions where post_id in :ids"
                        + " and exists (select 1 from _user u where u.id = post_reactions.user_id"
                        + " and u.disabled_at is null) group by post_id, type",
                postIds);
    }

    public Map<Long, List<ReactionSummary>> commentSummary(Collection<Long> commentIds) {
        return summary(
                "select comment_id, type, count(*) from comment_reactions where comment_id in :ids"
                        + " and exists (select 1 from _user u where u.id = comment_reactions.user_id"
                        + " and u.disabled_at is null) group by comment_id, type",
                commentIds);
    }

    private Map<Long, List<ReactionSummary>> summary(String sql, Collection<Long> ids) {
        Map<Long, List<ReactionSummary>> found = new LinkedHashMap<>();
        if (ids.isEmpty()) return found;
        List<?> rows = em.createNativeQuery(sql).setParameter("ids", ids).getResultList();
        Map<Long, List<ReactionSummary>> grouped = new HashMap<>();
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            long targetId = ((Number) row[0]).longValue();
            grouped.computeIfAbsent(targetId, k -> new ArrayList<>())
                    .add(new ReactionSummary(String.valueOf(row[1]), ((Number) row[2]).intValue()));
        }
        grouped.forEach((id, groups) -> found.put(id, ReactionSummary.sorted(groups)));
        return found;
    }

    /**
     * {@code CASE <coluna> WHEN :k0 THEN :v0 ... END} parametrizado:
     * um statement por conjunto, com valor por linha vindo do mapa —
     * é o que mantém o passe independente do tamanho do lote sem
     * laço de saves.
     */
    private static final class CaseSql {
        private final String expression;
        private final Map<String, Object> bindings = new LinkedHashMap<>();

        private CaseSql(String column, Map<Long, ?> valuesById, Function<Object, Object> convert) {
            this(column, valuesById, convert, null);
        }

        private CaseSql(String column, Map<Long, ?> valuesById, Function<Object, Object> convert, String cast) {
            StringBuilder sql = new StringBuilder("case ").append(column);
            int i = 0;
            for (Map.Entry<Long, ?> entry : valuesById.entrySet()) {
                sql.append(" when :k").append(i).append(" then ");
                if (cast != null) sql.append("cast(");
                sql.append(":v").append(i);
                if (cast != null) sql.append(" as ").append(cast).append(")");
                bindings.put("k" + i, entry.getKey());
                bindings.put("v" + i, convert.apply(entry.getValue()));
                i++;
            }
            expression = sql.append(" end").toString();
        }

        @SuppressWarnings("unchecked")
        static <V> CaseSql of(String column, Map<Long, V> valuesById, Function<V, Object> convert) {
            return new CaseSql(column, valuesById, value -> convert.apply((V) value));
        }

        /**
         * Variante com cast explícito de cada valor: dentro de um CASE o
         * Postgres não infere o tipo do parâmetro pelo contexto e o
         * recebe como text — contra uma coluna timestamp isso é erro
         * 42804 (o H2 coage em silêncio; quem pega é a stack real).
         * Regressão da #787, vista no E2E do PR #794.
         */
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
