package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.PostComment;
import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface PostCommentRepository extends JpaRepository<PostComment, Long> {

    /** Resolução do identificador público opaco (#571) para as rotas. */
    java.util.Optional<PostComment> findByPublicId(java.util.UUID publicId);

    // Tamanho do fio (#606): respostas são irmãs na raiz, então o
    // replyCount de qualquer comentário é o nº de respostas do fio
    // dele (raiz conta o fio inteiro; resposta, zero).
    @Query("select c.rootId,count(c) from PostComment c where c.rootId in :ids and c.id <> c.rootId group by c.rootId")
    List<Object[]> countReplies(@Param("ids") Collection<Long> ids);

    Optional<PostComment> findByIdAndPostId(Long id, Long postId);

    long countByAuthorIdAndCreatedAtAfter(Long authorId, Instant since);

    @Modifying(clearAutomatically = true)
    @Query(
            "update PostComment c set c.reactionCount=c.reactionCount+:delta where c.id=:id and c.reactionCount+:delta>=0")
    int addReactionCount(@Param("id") Long id, @Param("delta") int delta);
}
