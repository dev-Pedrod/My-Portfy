package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.CommentReaction;
import com.myportfy.engagement.domain.ReactionType;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface CommentReactionRepository extends JpaRepository<CommentReaction, Long> {
    Optional<CommentReaction> findByCommentIdAndUserId(Long commentId, Long userId);

    @Query("select r.comment.id,r.type from CommentReaction r where r.user.id=:userId and r.comment.id in :commentIds")
    List<Object[]> findMyReactions(@Param("userId") Long userId, @Param("commentIds") Collection<Long> commentIds);

    @Query("select distinct r.type from CommentReaction r where r.comment.id=:commentId")
    List<ReactionType> findTypesByCommentId(@Param("commentId") Long commentId);
}
