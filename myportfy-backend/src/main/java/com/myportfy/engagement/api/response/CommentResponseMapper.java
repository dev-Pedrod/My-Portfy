package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.UserMapper;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.media.application.CommentImageDelivery;
import java.util.List;

/** Entidade de comentário -> resposta (escrita devolve o estado salvo). */
public final class CommentResponseMapper {

    private CommentResponseMapper() {}

    public static CommentResponse toResponse(
            PostComment c, long replyCount, ReactionType mine, List<String> reactionTypes) {
        boolean deleted = c.getDeletedAt() != null;
        boolean parentDeleted = c.getParent() != null && c.getParent().getDeletedAt() != null;
        return new CommentResponse(
                c.getPublicId(),
                c.getPost().getPublicId(),
                c.getParent() == null ? null : c.getParent().getPublicId(),
                c.getDepth(),
                deleted ? null : content(c, parentDeleted),
                // Imagem entregue na medida da exibição (#640).
                deleted ? null : CommentImageDelivery.derive(c.getImageUrl()),
                deleted ? null : UserMapper.toResponse(c.getAuthor()),
                c.getCreatedAt(),
                deleted ? null : c.getEditedAt(),
                deleted,
                replyCount,
                deleted ? 0 : c.getReactionCount(),
                !deleted && mine != null,
                deleted || mine == null ? null : mine.name(),
                deleted ? List.of() : reactionTypes,
                replyTo(c, deleted, parentDeleted),
                c.getHiddenAt() != null);
    }

    private static String content(PostComment c, boolean parentDeleted) {
        if (!parentDeleted) return c.getContent();
        return withoutParentMention(c.getContent(), c.getParent().getAuthor().getUsername());
    }

    private static CommentResponse.ReplyTo replyTo(PostComment c, boolean deleted, boolean parentDeleted) {
        // Comentário removido não carrega replyTo, e resposta a
        // comentário removido não expõe o autor dele (#634).
        if (c.getParent() == null || deleted || parentDeleted) return null;
        return new CommentResponse.ReplyTo(
                c.getParent().getAuthor().getUsername(), c.getParent().getPublicId());
    }

    /**
     * Tira o prefixo de menção automática ({@code @username} no
     * início, regra da #606) do conteúdo exibido: quando o comentário
     * respondido foi removido, o prefixo identificaria o autor dele
     * (#634). Só a resposta muda — o conteúdo gravado não é tocado.
     */
    public static String withoutParentMention(String content, String parentUsername) {
        if (content == null || parentUsername == null) return content;
        String prefix = "@" + parentUsername;
        boolean matches = content.length() >= prefix.length()
                && content.regionMatches(true, 0, prefix, 0, prefix.length())
                && (content.length() == prefix.length() || content.charAt(prefix.length()) == ' ');
        return matches ? content.substring(prefix.length()).trim() : content;
    }
}
