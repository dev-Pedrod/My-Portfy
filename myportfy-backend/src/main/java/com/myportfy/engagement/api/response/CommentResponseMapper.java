package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.ReactionType;
import java.util.List;

/** Entidade de comentário -> resposta (escrita devolve o estado salvo). */
public final class CommentResponseMapper {

    private CommentResponseMapper() {}

    public static CommentResponse toResponse(
            PostComment c,
            long replyCount,
            ReactionType mine,
            List<String> reactionTypes,
            List<CommentResponse> replies) {
        boolean deleted = c.getDeletedAt() != null;
        return new CommentResponse(
                c.getPublicId(),
                c.getPost().getPublicId(),
                c.getParent() == null ? null : c.getParent().getPublicId(),
                c.getDepth(),
                deleted ? null : c.getContent(),
                deleted ? null : c.getImageUrl(),
                UserMapper.toResponse(c.getAuthor()),
                c.getCreatedAt(),
                c.getEditedAt(),
                deleted,
                replyCount,
                c.getReactionCount(),
                mine != null,
                mine == null ? null : mine.name(),
                reactionTypes,
                replies,
                c.getHiddenAt() != null);
    }
}
