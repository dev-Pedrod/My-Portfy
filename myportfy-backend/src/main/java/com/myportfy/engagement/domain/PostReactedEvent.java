package com.myportfy.engagement.domain;

import java.time.Instant;

/** Reação nova em post (transição sem → com do lote); {@code type} é o emoji canonizado (#855). */
public record PostReactedEvent(Long postId, Long actorId, Long authorId, String type, Instant reactedAt) {}
