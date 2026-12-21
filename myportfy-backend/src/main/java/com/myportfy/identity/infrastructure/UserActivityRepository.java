package com.myportfy.identity.infrastructure;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.Instant;

/**
 * Escrita da atividade pública por IDs, na mesma transação da ação:
 * insert idempotente (WHERE NOT EXISTS, portável Postgres/H2 e sem
 * depender do índice parcial) e delete ao desfazer. O(1) indexado.
 */
@Repository
public class UserActivityRepository {

    @PersistenceContext
    private EntityManager em;

    public void recordReaction(long actorId, long postId, Instant now) {
        em.createNativeQuery(
                        "insert into user_activity"
                                + " (actor_id, type, target_post_id, created_at)"
                                + " select :actor, 'REACTION', :post, :now"
                                + " where not exists (select 1 from user_activity"
                                + " where actor_id = :actor and type = 'REACTION'"
                                + " and target_post_id = :post)")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeReaction(long actorId, long postId) {
        em.createNativeQuery(
                        "delete from user_activity where actor_id = :actor"
                                + " and type = 'REACTION'"
                                + " and target_post_id = :post")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .executeUpdate();
    }

    public void recordComment(long actorId, long postId, long commentId,
                              Instant now) {
        em.createNativeQuery(
                        "insert into user_activity"
                                + " (actor_id, type, target_post_id,"
                                + " target_comment_id, created_at)"
                                + " select :actor, 'COMMENT', :post, :comment, :now"
                                + " where not exists (select 1 from user_activity"
                                + " where actor_id = :actor and type = 'COMMENT'"
                                + " and target_comment_id = :comment)")
                .setParameter("actor", actorId)
                .setParameter("post", postId)
                .setParameter("comment", commentId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeComment(long commentId) {
        em.createNativeQuery(
                        "delete from user_activity where type = 'COMMENT'"
                                + " and target_comment_id = :comment")
                .setParameter("comment", commentId)
                .executeUpdate();
    }

    public void recordFollow(long actorId, long targetUserId, Instant now) {
        em.createNativeQuery(
                        "insert into user_activity"
                                + " (actor_id, type, target_user_id, created_at)"
                                + " select :actor, 'FOLLOW', :target, :now"
                                + " where not exists (select 1 from user_activity"
                                + " where actor_id = :actor and type = 'FOLLOW'"
                                + " and target_user_id = :target)")
                .setParameter("actor", actorId)
                .setParameter("target", targetUserId)
                .setParameter("now", now)
                .executeUpdate();
    }

    public void removeFollow(long actorId, long targetUserId) {
        em.createNativeQuery(
                        "delete from user_activity where actor_id = :actor"
                                + " and type = 'FOLLOW'"
                                + " and target_user_id = :target")
                .setParameter("actor", actorId)
                .setParameter("target", targetUserId)
                .executeUpdate();
    }

    /** Bloquear remove os follows dos dois lados e as atividades deles. */
    public void removeFollowsBothWays(long userId, long otherId) {
        em.createNativeQuery(
                        "delete from user_activity where type = 'FOLLOW'"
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
        em.createNativeQuery(
                        "delete from user_activity"
                                + " where target_post_id = :post")
                .setParameter("post", postId)
                .executeUpdate();
    }
}
