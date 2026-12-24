package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.api.response.ReactionResponse;
import com.myportfy.engagement.api.response.ReactionUserResponse;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.api.response.Cursor;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import com.myportfy.social.application.UserActivityService;
import java.time.Instant;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PostReactionService {
    private final PostRepository posts;
    private final PostReactionRepository reactions;
    private final ConfirmedUser confirmedUser;
    private final ApplicationEventPublisher events;
    private final DistributedCache cache;
    private final EngagementQueryRepository queries;
    private final BlockMuteService blockMutes;
    private final CurrentUserProvider currentUser;
    private final UserActivityService activities;
    private final ReactionSupport support;

    public PostReactionService(
            PostRepository p,
            PostReactionRepository r,
            ConfirmedUser c,
            ApplicationEventPublisher e,
            DistributedCache cache,
            EngagementQueryRepository queries,
            BlockMuteService blockMutes,
            CurrentUserProvider currentUser,
            UserActivityService activities,
            ReactionSupport support) {
        posts = p;
        reactions = r;
        confirmedUser = c;
        events = e;
        this.cache = cache;
        this.queries = queries;
        this.blockMutes = blockMutes;
        this.currentUser = currentUser;
        this.activities = activities;
        this.support = support;
    }

    /**
     * Resolve o identificador de publicação da rota: só o {@code publicId}
     * (UUID, #592); id sequencial ou formato inválido é 404.
     */
    @Transactional(readOnly = true)
    public Long resolvePostId(String raw) {
        try {
            return posts.findByPublicId(java.util.UUID.fromString(raw))
                    .map(com.myportfy.content.domain.Post::getId)
                    .orElseThrow(
                            () -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
        } catch (IllegalArgumentException notUuid) {
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
    }

    @Transactional
    public ReactionResponse react(Long postId, String typeRaw) {
        ReactionType type = support.parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = support.requirePostForUpdate(postId);
        support.requirePostVisible(post, user.getId());
        // Captura antes do update em massa: addReactionCount limpa o
        // persistence context (clearAutomatically) e o autor lazy nao
        // deve ser acessado depois disso.
        Long authorId = post.getAuthor().getId();
        blockMutes.requireInteractionAllowed(user.getId(), authorId);
        var existing = reactions.findByPostIdAndUserId(postId, user.getId());
        if (existing.isEmpty()) {
            reactions.saveAndFlush(new PostReaction(post, user, type));
            activities.reacted(user.getId(), postId);
            posts.addReactionCount(postId, 1);
            // Contador exibido no feed público mudou: invalida a página base.
            cache.evictByPrefix("content:feed:public:");
            events.publishEvent(new PostReactedEvent(postId, user.getId(), authorId, type, Instant.now()));
        } else if (existing.get().getType() != type) {
            // Um tipo por usuário: trocar substitui, contador não muda, sem nova notificação.
            existing.get().setType(type);
            reactions.saveAndFlush(existing.get());
        }
        return new ReactionResponse(post.getPublicId(), count(postId), true, type, presentTypes(postId));
    }

    @Transactional
    public ReactionResponse unreact(Long postId, String typeRaw) {
        ReactionType type = support.parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = support.requirePostForUpdate(postId);
        support.requirePostVisible(post, user.getId());
        var existing = reactions.findByPostIdAndUserId(postId, user.getId());
        if (existing.isPresent()) {
            type = existing.get().getType();
            reactions.delete(existing.get());
            reactions.flush();
            activities.unreacted(user.getId(), postId);
            posts.addReactionCount(postId, -1);
            cache.evictByPrefix("content:feed:public:");
        }
        return new ReactionResponse(post.getPublicId(), count(postId), false, type, presentTypes(postId));
    }

    /** Tipos presentes após a mutação: o front usa como resumo autoritativo dos emojis. */
    private List<ReactionType> presentTypes(Long postId) {
        return ReactionType.inTrayOrder(reactions.findTypesByPostId(postId));
    }

    private int count(Long postId) {
        Integer c = posts.reactionCount(postId);
        return c == null ? 0 : c;
    }
    /** Quem reagiu em 1 query de projecao (reacao + usuario em join, pelo publicId). */
    @Transactional(readOnly = true)
    public CursorPage<ReactionUserResponse> list(String postPublicIdRaw, String cursorRaw, Integer limit) {
        java.util.UUID postPublicId;
        try {
            postPublicId = java.util.UUID.fromString(postPublicIdRaw);
        } catch (IllegalArgumentException notUuid) {
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
        Cursor cursor = Cursor.decodeDesc(cursorRaw);
        int size = Cursor.clampLimit(limit);
        var rows = queries.reactions(
                currentUser.id() == null ? -1L : currentUser.id(),
                postPublicId,
                cursor.createdAt(),
                cursor.id(),
                size + 1);
        if (rows == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        // Usuario desativado nao aparece na lista (como no join fetch anterior).
        rows = rows.stream().filter(r -> r.user() != null).toList();
        boolean more = rows.size() > size;
        if (more) rows = rows.subList(0, size);
        String next = more && !rows.isEmpty()
                ? Cursor.encode(
                        rows.get(rows.size() - 1).createdAt(),
                        rows.get(rows.size() - 1).id())
                : null;
        return new CursorPage<>(
                rows.stream()
                        .map(r -> new ReactionUserResponse(r.user(), ReactionType.valueOf(r.type()), r.createdAt()))
                        .toList(),
                next);
    }
}
