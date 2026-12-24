package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.ReactionType;
import java.util.List;

/** Entidade de comentário -> resposta (escrita devolve o estado salvo). */
public final class CommentResponseMapper {

    private CommentResponseMapper() {}

    public static CommentResponse toResponse(
            PostComment c, long replyCount, ReactionType mine, List<String> reactionTypes) {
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
                replyTo(c),
                c.getHiddenAt() != null);
    }

    private static CommentResponse.ReplyTo replyTo(PostComment c) {
        if (c.getParent() == null) return null;
        return new CommentResponse.ReplyTo(
                c.getParent().getAuthor().getUsername(), c.getParent().getPublicId());
    }
}
