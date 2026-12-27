package com.myportfy.engagement.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.engagement.api.response.ReactionListResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.engagement.api.response.ReactionUserResponse;
import com.myportfy.engagement.domain.ReactionEmoji;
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

    /**
     * Quem reagiu em 1 query (página + grupos do post): sem filtro,
     * todas as reações recente-primeiro; com {@code type} (um emoji),
     * só as daquele grupo, com o cursor andando dentro dele — os
     * grupos voltam sempre completos, para os chips da folha. Emoji
     * inválido no filtro é 422 {@code REACTION_EMOJI_INVALID} (#855),
     * a mesma validação da escrita.
     */
    @Transactional(readOnly = true)
    public ReactionListResponse list(String postPublicIdRaw, String cursorRaw, Integer limit, String typeRaw) {
        java.util.UUID postPublicId;
        try {
            postPublicId = java.util.UUID.fromString(postPublicIdRaw);
        } catch (IllegalArgumentException notUuid) {
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
        String typeFilter =
                typeRaw == null ? null : ReactionEmoji.parse(typeRaw).value();
        Cursor cursor = Cursor.decodeDesc(cursorRaw);
        int size = Cursor.clampLimit(limit);
        var data = queries.reactions(
                currentUser.id() == null ? -1L : currentUser.id(),
                postPublicId,
                cursor.createdAt(),
                cursor.id(),
                size + 1,
                typeFilter);
        if (data == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        // Usuario desativado ja nao vem da query: o filtro e no SQL,
        // antes do limit (#832) — aqui toda linha tem autor.
        var rows = data.rows();
        boolean more = rows.size() > size;
        if (more) rows = rows.subList(0, size);
        String next = more && !rows.isEmpty()
                ? Cursor.encode(
                        rows.get(rows.size() - 1).createdAt(),
                        rows.get(rows.size() - 1).id())
                : null;
        long total = data.groups().stream().mapToLong(ReactionSummary::count).sum();
        return new ReactionListResponse(
                rows.stream()
                        .map(r -> new ReactionUserResponse(r.user(), r.type(), r.createdAt()))
                        .toList(),
                next,
                data.groups(),
                total);
    }
}
