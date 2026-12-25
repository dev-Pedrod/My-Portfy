package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.api.response.ReactionResponse;
import com.myportfy.engagement.api.response.ReactionUserResponse;
import com.myportfy.engagement.domain.ReactionTarget;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.shared.api.response.Cursor;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PostReactionService {
    private final PostRepository posts;
    private final ConfirmedUser confirmedUser;
    private final EngagementQueryRepository queries;
    private final BlockMuteService blockMutes;
    private final CurrentUserProvider currentUser;
    private final ReactionSupport support;
    private final ApplyReactionBatch batch;

    public PostReactionService(
            PostRepository p,
            ConfirmedUser c,
            EngagementQueryRepository queries,
            BlockMuteService blockMutes,
            CurrentUserProvider currentUser,
            ReactionSupport support,
            ApplyReactionBatch batch) {
        posts = p;
        confirmedUser = c;
        this.queries = queries;
        this.blockMutes = blockMutes;
        this.currentUser = currentUser;
        this.support = support;
        this.batch = batch;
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

    /**
     * Reagir é o lote de um item só (#787): as validações do contrato
     * unitário (post travado, visibilidade, bloqueio) acontecem aqui
     * com os erros de sempre, e a aplicação — contador, escada,
     * atividade, notificação — é a do passe em conjunto.
     */
    @Transactional
    public ReactionResponse react(Long postId, String typeRaw) {
        ReactionType type = support.parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = support.requirePostForUpdate(postId);
        support.requirePostVisible(post, user.getId());
        Long authorId = post.getAuthor().getId();
        blockMutes.requireInteractionAllowed(user.getId(), authorId);
        var summary = batch.applyDesired(user, ReactionTarget.POST, postId, authorId, type, Instant.now());
        return new ReactionResponse(post.getPublicId(), summary.reactionCount(), true, type, summary.reactionTypes());
    }

    @Transactional
    public ReactionResponse unreact(Long postId, String typeRaw) {
        ReactionType requested = support.parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = support.requirePostForUpdate(postId);
        support.requirePostVisible(post, user.getId());
        Long authorId = post.getAuthor().getId();
        var summary = batch.applyDesired(user, ReactionTarget.POST, postId, authorId, null, Instant.now());
        // Contrato de sempre: o tipo devolvido é o que foi removido
        // (ou o pedido, quando não havia reação).
        ReactionType type = summary.previousType() != null ? summary.previousType() : requested;
        return new ReactionResponse(post.getPublicId(), summary.reactionCount(), false, type, summary.reactionTypes());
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
