package com.myportfy.social.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.api.response.FollowResponses.FollowState;
import com.myportfy.social.domain.UserFollowedEvent;
import com.myportfy.social.infrastructure.FollowRepository;
import java.time.Instant;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seguir/deixar de seguir.
 *
 * <p>Ameaça: conta abusiva seguindo em massa para gerar notificação
 * e e-mail (spam) — mitigado por login + e-mail confirmado, rate
 * limit por conta (bucket de conteúdo) e notificação agrupada com
 * janela anti-refollow. O seguidor vem sempre da sessão (JWT),
 * nunca do corpo/URL: sem IDOR.</p>
 *
 * <p>Complexidade: escrita O(1) indexada.</p>
 */
@Service
public class FollowService {

    private final ConfirmedUser confirmedUser;
    private final FollowRepository follows;
    private final BlockMuteService blockMutes;
    private final UserActivityService activities;
    private final ApplicationEventPublisher events;

    public FollowService(
            ConfirmedUser confirmedUser,
            FollowRepository follows,
            BlockMuteService blockMutes,
            UserActivityService activities,
            ApplicationEventPublisher events) {
        this.confirmedUser = confirmedUser;
        this.follows = follows;
        this.blockMutes = blockMutes;
        this.activities = activities;
        this.events = events;
    }

    /** Seguir é idempotente: repetir não duplica nem renotifica. */
    @Transactional
    public FollowState follow(String username) {
        User me = confirmedUser.require();
        long targetId = targetId(username);
        if (targetId == me.getId()) {
            throw InteractionException.unprocessable("CANNOT_FOLLOW_SELF", "Você não pode seguir a si mesmo.");
        }
        // Bloqueio em qualquer direção impede seguir (API, não só UI).
        blockMutes.requireInteractionAllowed(me.getId(), targetId);
        int inserted = follows.insert(me.getId(), targetId, Instant.now());
        if (inserted > 0) {
            activities.followed(me.getId(), targetId);
            events.publishEvent(new UserFollowedEvent(me.getId(), targetId));
        }
        return new FollowState(username, true, follows.followerCount(targetId));
    }

    /** Deixar de seguir é idempotente e não notifica. */
    @Transactional
    public FollowState unfollow(String username) {
        User me = confirmedUser.require();
        long targetId = targetId(username);
        if (follows.delete(me.getId(), targetId) > 0) {
            activities.unfollowed(me.getId(), targetId);
        }
        return new FollowState(username, false, follows.followerCount(targetId));
    }

    private long targetId(String username) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado.");
        }
        return follows.findActiveUserId(username.trim())
                .orElseThrow(() -> InteractionException.notFound("USER_NOT_FOUND", "Usuário não encontrado."));
    }
}
