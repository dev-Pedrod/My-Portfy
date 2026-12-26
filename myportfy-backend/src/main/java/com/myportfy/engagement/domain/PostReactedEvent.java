package com.myportfy.engagement.domain;

import java.time.Instant;

public record PostReactedEvent(Long postId, Long actorId, Long authorId, ReactionType type, Instant reactedAt) {}
