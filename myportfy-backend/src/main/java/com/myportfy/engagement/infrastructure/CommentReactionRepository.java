package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.CommentReaction;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface CommentReactionRepository extends JpaRepository<CommentReaction, Long> {
    Optional<CommentReaction> findByCommentIdAndUserId(Long commentId, Long userId);

    @Query("select r.comment.id,r.type from CommentReaction r where r.user.id=:userId and r.comment.id in :commentIds")
    List<Object[]> findMyReactions(@Param("userId") Long userId, @Param("commentIds") Collection<Long> commentIds);

    /**
     * Tipos acesos no comentário, só de contas ativas (#833): reação
     * de conta desativada não acende tipo enquanto ela está fora —
     * nativo porque o filtro é sobre o autor, que a JPQL da entidade
     * não alcança sem carregar o usuário (escondido pela restrição).
     */
    @Query(
            value = "select distinct r.type from comment_reactions r where r.comment_id = :commentId"
                    + " and exists (select 1 from _user u where u.id = r.user_id and u.disabled_at is null)",
            nativeQuery = true)
    List<String> findTypesByCommentId(@Param("commentId") Long commentId);
}
