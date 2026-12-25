package com.myportfy.social.application;

import com.myportfy.social.infrastructure.UserActivityRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;

/**
 * Atividade pública do perfil, gravada no momento da ação e removida
 * ao desfazer, sempre na transação de quem chama (reagir, comentar,
 * seguir). Favorito, denúncia e bloqueio nunca geram atividade.
 */
@Service
public class UserActivityService {

    private final UserActivityRepository activities;

    public UserActivityService(UserActivityRepository activities) {
        this.activities = activities;
    }

    public void reacted(long actorId, long postId) {
        activities.recordReaction(actorId, postId, Instant.now());
    }

    public void unreacted(long actorId, long postId) {
        activities.removeReaction(actorId, postId);
    }

    /** Lote de reações (#787): atividades dos posts que ganharam reação, num passe só. */
    public void reacted(long actorId, java.util.Collection<Long> postIds) {
        activities.recordReactions(actorId, postIds, Instant.now());
    }

    /** Lote de reações (#787): atividades dos posts que perderam a reação, num passe só. */
    public void unreacted(long actorId, java.util.Collection<Long> postIds) {
        activities.removeReactions(actorId, postIds);
    }

    public void commented(long actorId, long postId, long commentId) {
        activities.recordComment(actorId, postId, commentId, Instant.now());
    }

    public void commentDeleted(long commentId) {
        activities.removeComment(commentId);
    }

    public void followed(long actorId, long targetUserId) {
        activities.recordFollow(actorId, targetUserId, Instant.now());
    }

    public void unfollowed(long actorId, long targetUserId) {
        activities.removeFollow(actorId, targetUserId);
    }

    /** Lote de seguir (#791): atividades dos alvos que ganharam follow, num passe só. */
    public void followed(long actorId, java.util.Collection<Long> targetUserIds) {
        activities.recordFollows(actorId, targetUserIds, Instant.now());
    }

    /** Lote de seguir (#791): atividades dos alvos que perderam follow, num passe só. */
    public void unfollowed(long actorId, java.util.Collection<Long> targetUserIds) {
        activities.removeFollows(actorId, targetUserIds);
    }

    public void followsRemovedBothWays(long userId, long otherId) {
        activities.removeFollowsBothWays(userId, otherId);
    }

    public void postDeleted(long postId) {
        activities.removeByPost(postId);
    }
}
