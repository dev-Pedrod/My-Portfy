package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.engagement.domain.ReactionType;
import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface PostReactionRepository extends JpaRepository<PostReaction, Long> {
    boolean existsByPostIdAndUserIdAndType(Long postId, Long userId, ReactionType type);

    @Query("select r.post.id,r.type from PostReaction r where r.user.id=:userId and r.post.id in :postIds")
    List<Object[]> findMyReactions(@Param("userId") Long userId, @Param("postIds") Collection<Long> postIds);

    java.util.Optional<PostReaction> findByPostIdAndUserId(Long postId, Long userId);

    @Query("select distinct r.type from PostReaction r where r.post.id=:postId")
    List<ReactionType> findTypesByPostId(@Param("postId") Long postId);

    @Modifying(clearAutomatically = true)
    @Query("delete from PostReaction r where r.post.id=:postId and r.user.id=:userId and r.type=:type")
    int deleteReaction(@Param("postId") Long postId, @Param("userId") Long userId, @Param("type") ReactionType type);

    @Query(
            "select r from PostReaction r join fetch r.user where r.post.id=:postId and (r.createdAt<:cursorAt or (r.createdAt=:cursorAt and r.id<:cursorId)) order by r.createdAt desc,r.id desc")
    List<PostReaction> findPage(
            @Param("postId") Long postId,
            @Param("cursorAt") Instant cursorAt,
            @Param("cursorId") Long cursorId,
            org.springframework.data.domain.Pageable pageable);
}
