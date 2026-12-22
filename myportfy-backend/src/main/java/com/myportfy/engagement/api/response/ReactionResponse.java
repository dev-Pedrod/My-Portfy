package com.myportfy.engagement.api.response;

import com.myportfy.engagement.domain.ReactionType;

public record ReactionResponse(Long postId, int reactionCount, boolean reactedByMe, ReactionType type) {}
