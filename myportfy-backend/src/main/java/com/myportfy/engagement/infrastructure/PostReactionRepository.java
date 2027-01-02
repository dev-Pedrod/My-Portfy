package com.myportfy.engagement.infrastructure;

import com.myportfy.engagement.domain.PostReaction;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface PostReactionRepository extends JpaRepository<PostReaction, Long> {

    @Query("select r.post.id,r.type from PostReaction r where r.user.id=:userId and r.post.id in :postIds")
    List<Object[]> findMyReactions(@Param("userId") Long userId, @Param("postIds") Collection<Long> postIds);

    java.util.Optional<PostReaction> findByPostIdAndUserId(Long postId, Long userId);
}
