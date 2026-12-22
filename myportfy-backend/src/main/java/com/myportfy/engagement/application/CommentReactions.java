package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.api.response.CommentReactionResponse;
import com.myportfy.engagement.domain.CommentReaction;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reagir e desreagir em comentário, com contador consistente. */
@Service
public class CommentReactions {

    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final CommentReactionRepository commentReactions;
    private final ConfirmedUser confirmedUser;
    private final BlockMuteService blockMutes;

    public CommentReactions(
            PostRepository posts,
            PostCommentRepository comments,
            CommentReactionRepository commentReactions,
            ConfirmedUser confirmedUser,
            BlockMuteService blockMutes) {
        this.posts = posts;
        this.comments = comments;
        this.commentReactions = commentReactions;
        this.confirmedUser = confirmedUser;
        this.blockMutes = blockMutes;
    }

    private ReactionType parseType(String type) {
        if (type == null || type.isBlank()) return ReactionType.LIGHTNING;
        try {
            return ReactionType.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw InteractionException.unprocessable("INVALID_REACTION_TYPE", "Tipo de reação inválido.");
        }
    }

    @Transactional
    public CommentReactionResponse react(Long postId, Long commentId, String typeRaw) {
        ReactionType type = parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = post(postId);
        requirePostVisible(post, user.getId());
        PostComment comment = commentForUpdate(postId, commentId);
        requireCommentVisible(comment, user.getId());
        blockMutes.requireInteractionAllowed(user.getId(), post.getAuthor().getId());
        blockMutes.requireInteractionAllowed(user.getId(), comment.getAuthor().getId());
        if (comment.getDeletedAt() != null)
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        var existing = commentReactions.findByCommentIdAndUserId(commentId, user.getId());
        if (existing.isEmpty()) {
            commentReactions.saveAndFlush(new CommentReaction(comment, user, type));
            comments.addReactionCount(commentId, 1);
        } else if (existing.get().getType() != type) {
            existing.get().setType(type);
            commentReactions.saveAndFlush(existing.get());
        }
        PostComment fresh = comments.findById(commentId).orElseThrow();
        return new CommentReactionResponse(commentId, fresh.getReactionCount(), true, type, presentTypes(commentId));
    }

    @Transactional
    public CommentReactionResponse unreact(Long postId, Long commentId) {
        User user = confirmedUser.require();
        var post = posts.findById(postId)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(user.getId()))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        var comment = comments.findByIdAndPostIdForUpdate(commentId, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
        if (comment.getHiddenAt() != null && !comment.getAuthor().getId().equals(user.getId()))
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        var existing = commentReactions.findByCommentIdAndUserId(commentId, user.getId());
        ReactionType type = existing.map(CommentReaction::getType).orElse(ReactionType.LIGHTNING);
        if (existing.isPresent()) {
            commentReactions.delete(existing.get());
            commentReactions.flush();
            comments.addReactionCount(commentId, -1);
        }
        PostComment fresh = comments.findById(commentId).orElseThrow();
        return new CommentReactionResponse(commentId, fresh.getReactionCount(), false, type, presentTypes(commentId));
    }

    /** Tipos presentes após a mutação: o front usa como resumo autoritativo dos emojis. */
    private List<ReactionType> presentTypes(Long commentId) {
        return ReactionType.inTrayOrder(commentReactions.findTypesByCommentId(commentId));
    }

    private Post post(Long id) {
        return posts.findById(id)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
    }

    private PostComment commentForUpdate(Long postId, Long id) {
        return comments.findByIdAndPostIdForUpdate(id, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
    }

    private void requirePostVisible(Post post, Long userId) {
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
    }

    private void requireCommentVisible(PostComment comment, Long userId) {
        if (comment.getHiddenAt() != null && !comment.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
    }
}
