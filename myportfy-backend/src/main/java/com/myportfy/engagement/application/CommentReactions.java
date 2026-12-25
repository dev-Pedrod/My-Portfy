package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.engagement.api.response.CommentReactionResponse;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.engagement.domain.ReactionTarget;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reagir e desreagir em comentário, com contador consistente. */
@Service
public class CommentReactions {

    private final PostCommentRepository comments;
    private final ConfirmedUser confirmedUser;
    private final BlockMuteService blockMutes;
    private final ReactionSupport support;
    private final ApplyReactionBatch batch;

    public CommentReactions(
            PostCommentRepository comments,
            ConfirmedUser confirmedUser,
            BlockMuteService blockMutes,
            ReactionSupport support,
            ApplyReactionBatch batch) {
        this.comments = comments;
        this.confirmedUser = confirmedUser;
        this.blockMutes = blockMutes;
        this.support = support;
        this.batch = batch;
    }

    /**
     * Reagir é o lote de um item só (#787): as validações do contrato
     * unitário acontecem aqui com os erros de sempre, e a aplicação
     * (contador) é a do passe em conjunto.
     */
    @Transactional
    public CommentReactionResponse react(Long postId, Long commentId, String typeRaw) {
        ReactionType type = support.parseType(typeRaw);
        User user = confirmedUser.require();
        Post post = support.requirePost(postId);
        support.requirePostVisible(post, user.getId());
        PostComment comment = commentForUpdate(postId, commentId);
        requireCommentVisible(comment, user.getId());
        blockMutes.requireInteractionAllowed(user.getId(), post.getAuthor().getId());
        blockMutes.requireInteractionAllowed(user.getId(), comment.getAuthor().getId());
        if (comment.getDeletedAt() != null)
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        var summary = batch.applyDesired(
                user, ReactionTarget.COMMENT, commentId, post.getAuthor().getId(), type, Instant.now());
        return new CommentReactionResponse(
                comment.getPublicId(), summary.reactionCount(), true, type, summary.reactionTypes());
    }

    @Transactional
    public CommentReactionResponse unreact(Long postId, Long commentId) {
        User user = confirmedUser.require();
        var post = support.requirePost(postId);
        support.requirePostVisible(post, user.getId());
        var comment = comments.findByIdAndPostIdForUpdate(commentId, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
        if (comment.getHiddenAt() != null && !comment.getAuthor().getId().equals(user.getId()))
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
        var summary = batch.applyDesired(
                user, ReactionTarget.COMMENT, commentId, post.getAuthor().getId(), null, Instant.now());
        // Contrato de sempre: o tipo devolvido é o que foi removido
        // (ou o padrão LIGHTNING, quando não havia reação).
        ReactionType type = summary.previousType() != null ? summary.previousType() : ReactionType.LIGHTNING;
        return new CommentReactionResponse(
                comment.getPublicId(), summary.reactionCount(), false, type, summary.reactionTypes());
    }

    private PostComment commentForUpdate(Long postId, Long id) {
        return comments.findByIdAndPostIdForUpdate(id, postId)
                .orElseThrow(() -> InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado."));
    }

    private void requireCommentVisible(PostComment comment, Long userId) {
        if (comment.getHiddenAt() != null && !comment.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("COMMENT_NOT_FOUND", "Comentário não encontrado.");
    }
}
