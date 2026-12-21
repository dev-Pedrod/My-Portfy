package com.myportfy.identity.application;

import com.myportfy.identity.infrastructure.UserActivityRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;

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

    public void followsRemovedBothWays(long userId, long otherId) {
        activities.removeFollowsBothWays(userId, otherId);
    }

    public void postDeleted(long postId) {
        activities.removeByPost(postId);
    }
}
