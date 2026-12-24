package com.myportfy.engagement.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository.CommentRow;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.shared.api.response.Cursor;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Leitura de comentários em projeção (raízes, respostas, destaque). */
@Service
public class CommentQueries {

    private static final int FIRST_REPLIES_PER_ROOT = 5;

    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final CommentReactionRepository commentReactions;
    private final CurrentUserProvider currentUser;
    private final EngagementQueryRepository queries;
    private final BlockMuteService blockMutes;

    public CommentQueries(
            PostRepository posts,
            PostCommentRepository comments,
            CommentReactionRepository commentReactions,
            CurrentUserProvider currentUser,
            EngagementQueryRepository queries,
            BlockMuteService blockMutes) {
        this.posts = posts;
        this.comments = comments;
        this.commentReactions = commentReactions;
        this.currentUser = currentUser;
        this.queries = queries;
        this.blockMutes = blockMutes;
    }

    /**
     * Raizes em 2 queries no pior caso: projecao das raizes (autor,
     * contador de respostas e minha reacao no mesmo SQL) + primeiras
     * respostas de todas elas em lote. Sem post: a projecao volta null
     * (a existencia vem do LEFT JOIN, sem query extra de checagem).
     */
    @Transactional(readOnly = true)
    public CursorPage<CommentResponse> roots(String postPublicIdRaw, String cursorRaw, Integer limit, String sort) {
        int size = Cursor.clampLimit(limit);
        long me = currentUser.id() == null ? -1L : currentUser.id();
        List<CommentRow> rows;
        String next = null;
        if ("relevant".equalsIgnoreCase(sort)) {
            Double cursorScore = Double.MAX_VALUE;
            Long cursorId = 0L;
            if (cursorRaw != null && !cursorRaw.isBlank()) {
                try {
                    String[] parts =
                            new String(Base64.getUrlDecoder().decode(cursorRaw), StandardCharsets.UTF_8).split(":");
                    cursorScore = Double.parseDouble(parts[0]);
                    cursorId = Long.parseLong(parts[1]);
                } catch (Exception e) {
                    throw InteractionException.unprocessable("INVALID_CURSOR", "Cursor de paginação inválido.");
                }
            }
            rows = queries.rootsByRelevance(me, postPublicId(postPublicIdRaw), cursorScore, cursorId, size + 1);
            if (rows == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
            boolean more = rows.size() > size;
            if (more) rows = new ArrayList<>(rows.subList(0, size));
            if (more && !rows.isEmpty()) {
                CommentRow last = rows.get(rows.size() - 1);
                next = Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString((last.score() + ":" + last.id()).getBytes(StandardCharsets.UTF_8));
            }
        } else {
            Cursor cursor = Cursor.decodeAsc(cursorRaw);
            rows = queries.roots(me, postPublicId(postPublicIdRaw), cursor.createdAt(), cursor.id(), size + 1);
            if (rows == null) throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
            boolean more = rows.size() > size;
            if (more) rows = new ArrayList<>(rows.subList(0, size));
            next = more && !rows.isEmpty()
                    ? Cursor.encode(
                            rows.get(rows.size() - 1).createdAt(),
                            rows.get(rows.size() - 1).id())
                    : null;
        }
        Map<Long, List<CommentResponse>> firstByRoot = Map.of();
        if (!rows.isEmpty()) {
            firstByRoot = new HashMap<>();
            for (CommentRow reply :
                    queries.firstReplies(me, rows.stream().map(CommentRow::id).toList(), FIRST_REPLIES_PER_ROOT)) {
                firstByRoot
                        .computeIfAbsent(reply.parentId(), k -> new ArrayList<>())
                        .add(toResponse(reply, List.of()));
            }
        }
        Map<Long, List<CommentResponse>> first = firstByRoot;
        return new CursorPage<>(
                rows.stream()
                        .map(r -> toResponse(r, first.getOrDefault(r.id(), List.of())))
                        .toList(),
                next);
    }
    /** Previa do feed: comentario mais relevante por post, em lote. */
    @Transactional(readOnly = true)
    public java.util.Map<Long, CommentResponse> topComments(java.util.List<Long> postIds) {
        if (postIds == null || postIds.isEmpty()) return java.util.Map.of();
        java.util.List<Long> ids = postIds.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .limit(50)
                .toList();
        if (ids.isEmpty()) return java.util.Map.of();
        long me = currentUser.id() == null ? -1L : currentUser.id();
        java.util.Map<Long, CommentResponse> out = new java.util.LinkedHashMap<>();
        for (CommentRow r : queries.topComments(me, ids)) out.put(r.postId(), toResponse(r, List.of()));
        return out;
    }

    private CommentResponse toResponse(CommentRow r, List<CommentResponse> replies) {
        boolean deleted = r.deletedAt() != null;
        return new CommentResponse(
                r.publicId(),
                r.postPublicId(),
                r.parentPublicId(),
                r.depth(),
                deleted ? null : r.content(),
                deleted ? null : r.imageUrl(),
                r.author(),
                r.createdAt(),
                r.editedAt(),
                deleted,
                r.replyCount(),
                r.reactionCount(),
                r.myReactionType() != null,
                r.myReactionType(),
                r.reactionTypes(),
                replies,
                r.hiddenAt() != null);
    }

    private Map<Long, ReactionType> myReactions(Collection<Long> ids) {
        if (ids.isEmpty() || currentUser.id() == null) return Map.of();
        Map<Long, ReactionType> map = new HashMap<>();
        commentReactions.findMyReactions(currentUser.id(), ids).forEach(r -> map.put((Long) r[0], (ReactionType) r[1]));
        return map;
    }
    /** Respostas em 1 query de projecao (existencia do pai incluida). */
    @Transactional(readOnly = true)
    public CursorPage<CommentResponse> replies(
            String postPublicIdRaw, String commentPublicIdRaw, String cursorRaw, Integer limit) {
        Cursor cursor = Cursor.decodeAsc(cursorRaw);
        int size = Cursor.clampLimit(limit);
        long me = currentUser.id() == null ? -1L : currentUser.id();
        java.util.UUID postPublicId = postPublicId(postPublicIdRaw);
        java.util.UUID commentPublicId = parseUuid(commentPublicIdRaw);
        List<CommentRow> rows = commentPublicId == null
                ? null
                : queries.replies(me, postPublicId, commentPublicId, cursor.createdAt(), cursor.id(), size + 1);
        if (rows == null) {
            // A projecao volta null tanto para post inexistente quanto
            // para post ocultado ou com bloqueio bilateral. Responder
            // COMMENT_NOT_FOUND nos dois ultimos casos vazaria a
            // existencia e o estado de moderacao do post (oraculo):
            // os tres respondem o mesmo POST_NOT_FOUND, e o
            // COMMENT_NOT_FOUND fica so para post visivel sem o
            // comentario.
            Post post = post(postPublicId);
            requirePostVisible(post, currentUser.id());
            if (blockMutes.isBlockedEitherWay(me, post.getAuthor().getId())) {
                throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
            }
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        }
        boolean more = rows.size() > size;
        if (more) rows = new ArrayList<>(rows.subList(0, size));
        String next = more && !rows.isEmpty()
                ? Cursor.encode(
                        rows.get(rows.size() - 1).createdAt(),
                        rows.get(rows.size() - 1).id())
                : null;
        return new CursorPage<>(rows.stream().map(r -> toResponse(r, List.of())).toList(), next);
    }

    private Post post(java.util.UUID publicId) {
        return posts.findByPublicId(publicId)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
    }

    /** Identificador de post da rota: só o publicId (UUID, #592); outro formato é 404. */
    private java.util.UUID postPublicId(String raw) {
        java.util.UUID parsed = parseUuid(raw);
        if (parsed == null) {
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        }
        return parsed;
    }

    private static java.util.UUID parseUuid(String raw) {
        try {
            return java.util.UUID.fromString(raw);
        } catch (Exception notUuid) {
            return null;
        }
    }

    private void requirePostVisible(Post post, Long userId) {
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
    }
}
