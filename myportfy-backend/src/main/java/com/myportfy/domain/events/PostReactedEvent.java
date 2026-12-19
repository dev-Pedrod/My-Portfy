package com.myportfy.domain.events;
import com.myportfy.domain.enums.ReactionType;
import java.time.Instant;
public record PostReactedEvent(Long postId,Long actorId,Long authorId,ReactionType type,Instant reactedAt) {}
