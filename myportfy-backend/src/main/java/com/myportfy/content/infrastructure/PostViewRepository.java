package com.myportfy.content.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * Visualizações e profundidade por pessoa (#621): a linha de
 * {@code post_view} é a fonte do estado (flags de interação da
 * pessoa com o post) e os contadores do {@code _post} são mantidos
 * por delta na mesma transação de cada gesto — nunca por soma de
 * eventos. A contribuição de uma pessoa ao {@code engagement_score}
 * é função pura do estado dela: reagiu 3 + comentou 4 + salvou 5
 * (teto 12) + retorno 1 por vez (teto 3).
 *
 * <p>Complexidade: cada gesto é O(1) em statements indexados pela
 * PK (user_id, post_id); o lote de impressões é 1 insert em
 * conjunto + 1 update em conjunto.</p>
 */
@Repository
public class PostViewRepository {

    @PersistenceContext
    private EntityManager em;

    /** Contribuição da escada para o estado dado (sem o retorno). */
    static int ladderContribution(boolean reacted, boolean commented, boolean saved, int returnCount) {
        int base = (reacted ? 3 : 0) + (commented ? 4 : 0) + (saved ? 5 : 0);
        return Math.min(12, base) + Math.min(3, returnCount);
    }

    /**
     * Impressões em lote (posts efetivamente exibidos na tela): cria
     * a linha de quem ainda não tinha, em 1 insert em conjunto —
     * autor não conta no próprio post e publicId desconhecido é
     * ignorado item a item. O {@code view_count} sobe só pelas
     * linhas criadas, identificadas pelo {@code viewed_at} do lote.
     *
     * @return quantas linhas novas foram criadas
     */
    public int registerImpressions(long userId, List<UUID> publicIds, Instant now) {
        if (publicIds.isEmpty()) return 0;
        // O instante do lote marca as linhas criadas (é o viewed_at
        // delas): truncado em microssegundos, a precisão da coluna,
        // para a igualdade do update valer no Postgres e no H2.
        Instant batchMark = now.truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        int created = em.createNativeQuery("insert into post_view (user_id, post_id, reacted, commented,"
                        + " saved, interacted, viewed_at, return_count)"
                        + " select :me, p.id, false, false, false, false, :now, 0 from _post p"
                        + " where p.public_id in :publicIds and p.user_id <> :me"
                        + " on conflict do nothing")
                .setParameter("me", userId)
                .setParameter("publicIds", publicIds)
                .setParameter("now", Timestamp.from(batchMark))
                .executeUpdate();
        if (created > 0) {
            em.createNativeQuery("update _post p set view_count = view_count + 1"
                            + " where exists (select 1 from post_view pv"
                            + " where pv.post_id = p.id and pv.user_id = :me"
                            + " and pv.viewed_at = :now)")
                    .setParameter("me", userId)
                    .setParameter("now", Timestamp.from(batchMark))
                    .executeUpdate();
        }
        return created;
    }

    /**
     * Retorno ao detalhe: conta quando quem abre já tinha linha,
     * não é o autor, passou da janela de 10 minutos desde a última
     * abertura contada e a pessoa ainda não bateu o teto de 5
     * retornos no agregado. O delta da escada entra junto.
     *
     * @return true se o retorno contou
     */
    public boolean registerReturn(long userId, long postId, Instant now) {
        // A janela é comparada no banco (timestamp contra timestamp):
        // o tipo que o driver devolve para a coluna varia e a
        // comparação em Java já falhou por isso.
        List<?> rows = em.createNativeQuery("select pv.reacted, pv.commented, pv.saved,"
                        + " pv.return_count, p.user_id,"
                        + " case when coalesce(pv.last_return_at, pv.viewed_at) <= :windowStart"
                        + " then 1 else 0 end as countable"
                        + " from post_view pv join _post p on p.id = pv.post_id"
                        + " where pv.user_id = :me and pv.post_id = :post")
                .setParameter("me", userId)
                .setParameter("post", postId)
                .setParameter("windowStart", Timestamp.from(now.minusSeconds(600)))
                .getResultList();
        if (rows.isEmpty()) return false;
        Object[] row = (Object[]) rows.get(0);
        long authorId = ((Number) row[4]).longValue();
        if (authorId == userId) return false;
        int returnCount = ((Number) row[3]).intValue();
        if (returnCount >= 5) return false;
        if (((Number) row[5]).intValue() == 0) return false;

        int before = ladderContribution(truth(row[0]), truth(row[1]), truth(row[2]), returnCount);
        int after = ladderContribution(truth(row[0]), truth(row[1]), truth(row[2]), returnCount + 1);
        em.createNativeQuery("update post_view set return_count = return_count + 1,"
                        + " last_return_at = :now where user_id = :me and post_id = :post")
                .setParameter("me", userId)
                .setParameter("post", postId)
                .setParameter("now", Timestamp.from(now))
                .executeUpdate();
        em.createNativeQuery("update _post set return_count = return_count + 1" + " where id = :post")
                .setParameter("post", postId)
                .executeUpdate();
        addEngagement(postId, after - before);
        return true;
    }

    /**
     * Passe das reações em lote (#787): aplica, em conjunto, as
     * transições de reação de uma pessoa em vários posts — garante
     * as linhas (quem interage, viu), sobe/desce o
     * {@code engagement_score} pelo delta da escada (±3, lido do
     * estado atual da flag, como no {@link #markFlag}) e vira as
     * flags. Troca de tipo e item sem transição não entram aqui:
     * não mexem em flag nem em score, como no caminho unitário.
     *
     * @param ensuredPostIds posts com transição (linha garantida)
     * @param newlyReactedIds transição sem reação → com reação
     * @param unreactedIds transição com reação → sem reação
     */
    public void applyReactionStates(
            long userId,
            java.util.Collection<Long> ensuredPostIds,
            java.util.Collection<Long> newlyReactedIds,
            java.util.Collection<Long> unreactedIds,
            Instant now) {
        if (!ensuredPostIds.isEmpty()) {
            Instant batchMark = now.truncatedTo(java.time.temporal.ChronoUnit.MICROS);
            int created = em.createNativeQuery("insert into post_view (user_id, post_id, reacted, commented,"
                            + " saved, interacted, viewed_at, return_count)"
                            + " select :me, p.id, false, false, false, false, :now, 0 from _post p"
                            + " where p.id in :posts and p.user_id <> :me"
                            + " on conflict do nothing")
                    .setParameter("me", userId)
                    .setParameter("posts", ensuredPostIds)
                    .setParameter("now", Timestamp.from(batchMark))
                    .executeUpdate();
            if (created > 0) {
                em.createNativeQuery("update _post p set view_count = view_count + 1"
                                + " where exists (select 1 from post_view pv"
                                + " where pv.post_id = p.id and pv.user_id = :me"
                                + " and pv.viewed_at = :now)")
                        .setParameter("me", userId)
                        .setParameter("now", Timestamp.from(batchMark))
                        .executeUpdate();
            }
        }
        if (!newlyReactedIds.isEmpty()) {
            em.createNativeQuery("update _post p set engagement_score = engagement_score + 3"
                            + " where p.id in :posts and exists (select 1 from post_view pv"
                            + " where pv.post_id = p.id and pv.user_id = :me and pv.reacted = false)")
                    .setParameter("me", userId)
                    .setParameter("posts", newlyReactedIds)
                    .executeUpdate();
            em.createNativeQuery("update post_view set reacted = true, interacted = true"
                            + " where user_id = :me and post_id in :posts")
                    .setParameter("me", userId)
                    .setParameter("posts", newlyReactedIds)
                    .executeUpdate();
        }
        if (!unreactedIds.isEmpty()) {
            em.createNativeQuery("update _post p set engagement_score = engagement_score - 3"
                            + " where p.id in :posts and p.engagement_score - 3 >= 0"
                            + " and exists (select 1 from post_view pv"
                            + " where pv.post_id = p.id and pv.user_id = :me and pv.reacted = true)")
                    .setParameter("me", userId)
                    .setParameter("posts", unreactedIds)
                    .executeUpdate();
            em.createNativeQuery("update post_view set reacted = false, interacted = true"
                            + " where user_id = :me and post_id in :posts and reacted = true")
                    .setParameter("me", userId)
                    .setParameter("posts", unreactedIds)
                    .executeUpdate();
        }
    }

    /** Marca/desmarca o gesto de reação da pessoa, com o delta da escada. */
    public void markReacted(long userId, long postId, boolean reacted, Instant now) {
        markFlag(userId, postId, "reacted", reacted, now);
    }

    /** Marca/desmarca o gesto de salvar (binário por pessoa). */
    public void markSaved(long userId, long postId, boolean saved, Instant now) {
        markFlag(userId, postId, "saved", saved, now);
    }

    /**
     * Sincroniza a flag de comentário com o estado vivo: a pessoa
     * conta como comentarista enquanto tiver ao menos um comentário
     * não apagado no post. Chamado após criar e após apagar.
     */
    public void syncCommented(long userId, long postId, Instant now) {
        Number live = (Number) em.createNativeQuery("select count(*) from post_comments"
                        + " where post_id = :post and author_id = :me and deleted_at is null")
                .setParameter("post", postId)
                .setParameter("me", userId)
                .getSingleResult();
        markFlag(userId, postId, "commented", live.longValue() > 0, now);
    }

    private void markFlag(long userId, long postId, String flag, boolean value, Instant now) {
        ensureRow(userId, postId, now);
        List<?> rows = em.createNativeQuery("select reacted, commented, saved, return_count"
                        + " from post_view where user_id = :me and post_id = :post")
                .setParameter("me", userId)
                .setParameter("post", postId)
                .getResultList();
        if (rows.isEmpty()) return; // autor no próprio post: não conta
        Object[] row = (Object[]) rows.get(0);
        boolean reacted = truth(row[0]);
        boolean commented = truth(row[1]);
        boolean saved = truth(row[2]);
        int returnCount = ((Number) row[3]).intValue();
        boolean current =
                switch (flag) {
                    case "reacted" -> reacted;
                    case "commented" -> commented;
                    default -> saved;
                };
        if (current == value) return;
        int before = ladderContribution(reacted, commented, saved, returnCount);
        switch (flag) {
            case "reacted" -> reacted = value;
            case "commented" -> commented = value;
            default -> saved = value;
        }
        int after = ladderContribution(reacted, commented, saved, returnCount);
        em.createNativeQuery("update post_view set " + flag + " = :value,"
                        + " interacted = true where user_id = :me and post_id = :post")
                .setParameter("value", value)
                .setParameter("me", userId)
                .setParameter("post", postId)
                .executeUpdate();
        addEngagement(postId, after - before);
    }

    /**
     * Garante a linha da pessoa no post (quem interage, viu): linha
     * nova nasce contando a visualização dela no {@code view_count}.
     * O autor nunca ganha linha no próprio post.
     */
    private void ensureRow(long userId, long postId, Instant now) {
        int created = em.createNativeQuery("insert into post_view (user_id, post_id, reacted, commented,"
                        + " saved, interacted, viewed_at, return_count)"
                        + " select :me, p.id, false, false, false, false, :now, 0 from _post p"
                        + " where p.id = :post and p.user_id <> :me"
                        + " on conflict do nothing")
                .setParameter("me", userId)
                .setParameter("post", postId)
                .setParameter("now", Timestamp.from(now))
                .executeUpdate();
        if (created > 0) {
            em.createNativeQuery("update _post set view_count = view_count + 1 where id = :post")
                    .setParameter("post", postId)
                    .executeUpdate();
        }
    }

    private void addEngagement(long postId, int delta) {
        if (delta == 0) return;
        em.createNativeQuery("update _post set engagement_score = engagement_score + :delta"
                        + " where id = :post and engagement_score + :delta >= 0")
                .setParameter("delta", delta)
                .setParameter("post", postId)
                .executeUpdate();
    }

    private static boolean truth(Object value) {
        if (value instanceof Boolean b) return b;
        if (value instanceof Number n) return n.intValue() != 0;
        return Boolean.parseBoolean(String.valueOf(value));
    }
}
