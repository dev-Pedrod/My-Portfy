package com.myportfy.social.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.Instant;
import org.springframework.stereotype.Repository;

/**
 * Escrita da atividade pública por IDs, na mesma transação da ação:
 * insert idempotente (WHERE NOT EXISTS, portável Postgres/H2 e sem
 * depender do índice parcial) e delete ao desfazer. O(1) indexado.
 * Interação com o próprio conteúdo não é atividade: comentar ou
 * reagir no próprio post (e seguir a si mesmo) não grava linha —
 * a aba de interações lista o que a pessoa fez no conteúdo alheio.
 */
@Repository
public class UserActivityRepository {

    @PersistenceContext
    private EntityManager em;

    public void recordReaction(long actorId, long postId, Instant now) {
        em.createNativeQuery("insert into user_activity"
                        + " (actor_id, type, target_post_id, created_at)"
                        + " select :actor, 'REACTION', :post, :now"
                        + " where not exists (select 1 from user_activity"
                        + " where actor_id = :actor and type = 'REACTION'"
                        + " and target_post_id = :post)"
                        + " and exists (select 1 from _post p"
                        + " where p.id = :post and p.user_id <> :actor)")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeReaction(long actorId, long postId) {
        em.createNativeQuery("delete from user_activity where actor_id = :actor"
                        + " and type = 'REACTION'"
                        + " and target_post_id = :post")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .executeUpdate();
    }

    /** Lote de reações (#787): registra a atividade dos posts que ganharam reação, em 1 insert em conjunto. */
    public void recordReactions(long actorId, java.util.Collection<Long> postIds, Instant now) {
        if (postIds.isEmpty()) return;
        em.createNativeQuery("insert into user_activity"
                        + " (actor_id, type, target_post_id, created_at)"
                        + " select :actor, 'REACTION', p.id, :now from _post p"
                        + " where p.id in :posts and p.user_id <> :actor"
                        + " and not exists (select 1 from user_activity ua"
                        + " where ua.actor_id = :actor and ua.type = 'REACTION'"
                        + " and ua.target_post_id = p.id)")
                .setParameter("actor", actorId)
                .setParameter("posts", postIds)
                .setParameter("now", now)
                .executeUpdate();
    }

    /** Lote de reações (#787): remove a atividade dos posts que perderam a reação, em 1 delete em conjunto. */
    public void removeReactions(long actorId, java.util.Collection<Long> postIds) {
        if (postIds.isEmpty()) return;
        em.createNativeQuery("delete from user_activity where actor_id = :actor"
                        + " and type = 'REACTION'"
                        + " and target_post_id in :posts")
                .setParameter("actor", actorId)
                .setParameter("posts", postIds)
                .executeUpdate();
    }

    public void recordComment(long actorId, long postId, long commentId, Instant now) {
        em.createNativeQuery("insert into user_activity"
                        + " (actor_id, type, target_post_id,"
                        + " target_comment_id, created_at)"
                        + " select :actor, 'COMMENT', :post, :comment, :now"
                        + " where not exists (select 1 from user_activity"
                        + " where actor_id = :actor and type = 'COMMENT'"
                        + " and target_comment_id = :comment)"
                        + " and exists (select 1 from _post p"
                        + " where p.id = :post and p.user_id <> :actor)")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .setParameter("comment", commentId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeComment(long commentId) {
        em.createNativeQuery("delete from user_activity where type = 'COMMENT'" + " and target_comment_id = :comment")
                .setParameter("comment", commentId)
                .executeUpdate();
    }

    public void recordFollow(long actorId, long targetUserId, Instant now) {
        em.createNativeQuery("insert into user_activity"
                        + " (actor_id, type, target_user_id, created_at)"
                        + " select :actor, 'FOLLOW', :target, :now"
                        + " where :actor <> :target"
                        + " and not exists (select 1 from user_activity"
                        + " where actor_id = :actor and type = 'FOLLOW'"
                        + " and target_user_id = :target)")
                .setParameter("actor", actorId)
                .setParameter("target", targetUserId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeFollow(long actorId, long targetUserId) {
        em.createNativeQuery("delete from user_activity where actor_id = :actor"
                        + " and type = 'FOLLOW'"
                        + " and target_user_id = :target")
                .setParameter("actor", actorId)
                .setParameter("target", targetUserId)
                .executeUpdate();
    }

    /** Lote de seguir (#791): registra a atividade dos alvos que ganharam follow, em 1 insert em conjunto. */
    public void recordFollows(long actorId, java.util.Collection<Long> targetUserIds, Instant now) {
        if (targetUserIds.isEmpty()) return;
        em.createNativeQuery("insert into user_activity"
                        + " (actor_id, type, target_user_id, created_at)"
                        + " select :actor, 'FOLLOW', u.id, :now from _user u"
                        + " where u.id in :targets and u.id <> :actor"
                        + " and not exists (select 1 from user_activity ua"
                        + " where ua.actor_id = :actor and ua.type = 'FOLLOW'"
                        + " and ua.target_user_id = u.id)")
                .setParameter("actor", actorId)
                .setParameter("targets", targetUserIds)
                .setParameter("now", now)
                .executeUpdate();
    }

    /** Lote de seguir (#791): remove a atividade dos alvos que perderam follow, em 1 delete em conjunto. */
    public void removeFollows(long actorId, java.util.Collection<Long> targetUserIds) {
        if (targetUserIds.isEmpty()) return;
        em.createNativeQuery("delete from user_activity where actor_id = :actor"
                        + " and type = 'FOLLOW'"
                        + " and target_user_id in :targets")
                .setParameter("actor", actorId)
                .setParameter("targets", targetUserIds)
                .executeUpdate();
    }

    /** Bloquear remove os follows dos dois lados e as atividades deles. */
    public void removeFollowsBothWays(long userId, long otherId) {
        em.createNativeQuery("delete from user_activity where type = 'FOLLOW'"
                        + " and ((actor_id = :user"
                        + " and target_user_id = :other)"
                        + " or (actor_id = :other"
                        + " and target_user_id = :user))")
                .setParameter("user", userId)
                .setParameter("other", otherId)
                .executeUpdate();
    }

    /** Post excluído some das interações de quem reagiu/comentou nele. */
    public void removeByPost(long postId) {
        em.createNativeQuery("delete from user_activity" + " where target_post_id = :post")
                .setParameter("post", postId)
                .executeUpdate();
    }
}
