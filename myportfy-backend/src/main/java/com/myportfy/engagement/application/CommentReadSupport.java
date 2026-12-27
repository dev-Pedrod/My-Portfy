package com.myportfy.engagement.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Leitura de apoio dos comentários: contagem de respostas, minha
 * reação e resumo de reações por comentário. Separado do caso de uso
 * de escrita (PostCommentService) para ele ficar só com
 * criação/edição/exclusão.
 */
@Component
public class CommentReadSupport {

    private final PostCommentRepository comments;
    private final CommentReactionRepository commentReactions;
    private final CurrentUserProvider currentUser;

    public CommentReadSupport(
            PostCommentRepository comments,
            CommentReactionRepository commentReactions,
            CurrentUserProvider currentUser) {
        this.comments = comments;
        this.commentReactions = commentReactions;
        this.currentUser = currentUser;
    }

    public Map<Long, String> myReactions(Collection<Long> ids) {
        if (ids.isEmpty() || currentUser.id() == null) return Map.of();
        Map<Long, String> map = new HashMap<>();
        commentReactions.findMyReactions(currentUser.id(), ids).forEach(r -> map.put((Long) r[0], (String) r[1]));
        return map;
    }

    public Map<Long, Long> replyCounts(Collection<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<Long, Long> map = new HashMap<>();
        comments.countReplies(ids).forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }

    /** Resumo agrupado do comentário (emoji + contagem), contagem desc. */
    public List<ReactionSummary> reactionSummary(Long commentId) {
        return ReactionSummary.sorted(commentReactions.findSummaryByCommentId(commentId).stream()
                .map(r -> new ReactionSummary((String) r[0], ((Number) r[1]).intValue()))
                .toList());
    }
}
