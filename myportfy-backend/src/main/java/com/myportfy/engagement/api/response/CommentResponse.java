package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.UserResponse;
import java.time.Instant;
import java.util.List;

public record CommentResponse(
        Long id,
        Long postId,
        Long parentId,
        int depth,
        String content,
        String imageUrl,
        UserResponse author,
        Instant createdAt,
        Instant editedAt,
        boolean deleted,
        long replyCount,
        int reactionCount,
        boolean reactedByMe,
        String myReactionType,
        List<String> reactionTypes,
        List<CommentResponse> replies,
        boolean hidden) {}
