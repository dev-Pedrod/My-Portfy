package com.myportfy.engagement.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.api.response.ReactionUserResponse;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.shared.api.response.Cursor;
import com.myportfy.shared.domain.InteractionException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Leitura das reações do post (quem reagiu). A escrita de reação é
 * só do lote ({@link ApplyReactionBatch}); os endpoints unitários
 * de escrita saíram na #789.
 */
@Service
public class PostReactionService {
    private final EngagementQueryRepository queries;
    private final CurrentUserProvider currentUser;

    public PostReactionService(EngagementQueryRepository queries, CurrentUserProvider currentUser) {
        this.queries = queries;
        this.currentUser = currentUser;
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
