package com.myportfy.identity.application;

import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.api.FollowDtos.FollowPage;
import com.myportfy.identity.api.FollowDtos.FollowState;
import com.myportfy.identity.api.FollowDtos.FollowUserDto;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.UserFollowedEvent;
import com.myportfy.identity.infrastructure.FollowRepository;
import com.myportfy.shared.domain.InteractionException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * Seguir/deixar de seguir e listas de seguidores/seguindo.
 *
 * <p>Ameaça: conta abusiva seguindo em massa para gerar notificação
 * e e-mail (spam) — mitigado por login + e-mail confirmado, rate
 * limit por conta (bucket de conteúdo) e notificação agrupada com
 * janela anti-refollow. O seguidor vem sempre da sessão (JWT),
 * nunca do corpo/URL: sem IDOR.</p>
 *
 * <p>Complexidade: escrita O(1) indexada; listas O(size) com keyset;
 * memória O(size).</p>
 */
@Service
public class FollowService {

    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final FollowRepository follows;
    private final BlockMuteService blockMutes;
    private final UserActivityService activities;
    private final ApplicationEventPublisher events;

    public FollowService(ConfirmedUser confirmedUser,
                         CurrentUserProvider currentUser,
                         FollowRepository follows,
                         BlockMuteService blockMutes,
                         UserActivityService activities,
                         ApplicationEventPublisher events) {
        this.confirmedUser = confirmedUser;
        this.currentUser = currentUser;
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
            throw InteractionException.unprocessable(
                    "CANNOT_FOLLOW_SELF", "Você não pode seguir a si mesmo.");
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

    @Transactional(readOnly = true)
    public FollowPage followers(String username, String cursorRaw, Integer sizeRaw) {
        return page(username, cursorRaw, sizeRaw, (cursor, limit) ->
                follows.followers(username, viewerId(), cursor.at(), cursor.id(), limit));
    }

    @Transactional(readOnly = true)
    public FollowPage following(String username, String cursorRaw, Integer sizeRaw) {
        return page(username, cursorRaw, sizeRaw, (cursor, limit) ->
                follows.following(username, viewerId(), cursor.at(), cursor.id(), limit));
    }

    private long targetId(String username) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        return follows.findActiveUserId(username.trim()).orElseThrow(() ->
                InteractionException.notFound(
                        "USER_NOT_FOUND", "Usuário não encontrado."));
    }

    private long viewerId() {
        Long id = currentUser.id();
        return id == null ? -1L : id;
    }

    private interface PageQuery {
        FollowRepository.FollowList run(FollowCursor cursor, int limit);
    }

    private FollowPage page(String username, String cursorRaw, Integer sizeRaw,
                            PageQuery query) {
        if (username == null || username.isBlank() || username.length() > 64) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        FollowRepository.FollowList result =
                query.run(FollowCursor.decode(cursorRaw), size + 1);
        if (!result.userExists()) {
            throw InteractionException.notFound(
                    "USER_NOT_FOUND", "Usuário não encontrado.");
        }
        List<FollowUserDto> rows = result.items();
        boolean hasNext = rows.size() > size;
        List<FollowUserDto> items = hasNext
                ? new ArrayList<>(rows.subList(0, size)) : rows;
        String nextCursor = hasNext && !items.isEmpty()
                ? FollowCursor.encode(items.get(items.size() - 1)) : null;
        return new FollowPage(items, nextCursor);
    }

    /**
     * Cursor opaco (followedAt com precisão total, id): o Cursor
     * genérico usa epochMilli e pularia follows do mesmo
     * milissegundo, como no feed.
     */
    private record FollowCursor(Instant at, long id) {
        static final FollowCursor FIRST =
                new FollowCursor(Instant.parse("9999-12-31T23:59:59Z"), Long.MAX_VALUE);

        static String encode(FollowUserDto last) {
            String raw = last.followedAt() + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static FollowCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return FIRST;
            }
            try {
                String decoded = new String(
                        Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
                int separator = decoded.lastIndexOf('|');
                return new FollowCursor(
                        Instant.parse(decoded.substring(0, separator)),
                        Long.parseLong(decoded.substring(separator + 1)));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
