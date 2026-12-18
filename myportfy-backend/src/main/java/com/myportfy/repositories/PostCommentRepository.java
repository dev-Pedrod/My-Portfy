package com.myportfy.repositories;
import com.myportfy.domain.PostComment;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.*;
public interface PostCommentRepository extends JpaRepository<PostComment,Long>{
 @Query("select c from PostComment c join fetch c.author left join fetch c.parent where c.post.id=:postId and c.parent is null and (:cursorAt is null or c.createdAt>:cursorAt or (c.createdAt=:cursorAt and c.id>:cursorId)) order by c.createdAt asc,c.id asc")
 List<PostComment> findRoots(@Param("postId") Long postId,@Param("cursorAt") Instant cursorAt,@Param("cursorId") Long cursorId,Pageable pageable);
 @Query("select c from PostComment c join fetch c.author left join fetch c.parent where c.parent.id=:parentId and (:cursorAt is null or c.createdAt>:cursorAt or (c.createdAt=:cursorAt and c.id>:cursorId)) order by c.createdAt asc,c.id asc")
 List<PostComment> findReplies(@Param("parentId") Long parentId,@Param("cursorAt") Instant cursorAt,@Param("cursorId") Long cursorId,Pageable pageable);
 @Query("select c.parent.id,count(c) from PostComment c where c.parent.id in :ids group by c.parent.id")
 List<Object[]> countReplies(@Param("ids") Collection<Long> ids);
 Optional<PostComment> findByIdAndPostId(Long id,Long postId);
 // Relevância: reações decaindo com a idade (score por hora, +2h de suavização).
 @Query(value="select * from post_comments c where c.post_id=:postId and c.parent_id is null and (:cursorScore is null or (c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5)) < :cursorScore or ((c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5)) = :cursorScore and c.id > :cursorId)) order by (c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5)) desc, c.id asc", nativeQuery=true)
 List<PostComment> findRootsByRelevance(@Param("postId") Long postId,@Param("cursorScore") Double cursorScore,@Param("cursorId") Long cursorId,Pageable pageable);
 @Query(value="select c.reaction_count * 1.0 / power((extract(epoch from now()) - extract(epoch from c.created_at))/3600.0 + 2, 1.5) from post_comments c where c.id=:id", nativeQuery=true)
 Double relevanceScore(@Param("id") Long id);
 @Modifying(clearAutomatically=true) @Query("update PostComment c set c.reactionCount=c.reactionCount+:delta where c.id=:id and c.reactionCount+:delta>=0")
 int addReactionCount(@Param("id") Long id,@Param("delta") int delta);
}
