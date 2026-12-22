package com.myportfy.engagement.api.response;

import com.myportfy.engagement.domain.ReactionType;
import java.util.List;

public record ReactionResponse(
        Long postId, int reactionCount, boolean reactedByMe, ReactionType type, List<ReactionType> reactionTypes) {}
