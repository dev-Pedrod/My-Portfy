package com.myportfy.engagement.api.response;

import com.myportfy.engagement.domain.ReactionType;

public record CommentReactionResponse(Long commentId, int reactionCount, boolean reactedByMe, ReactionType type) {}
