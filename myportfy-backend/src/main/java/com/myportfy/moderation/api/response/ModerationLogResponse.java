package com.myportfy.moderation.api.response;

import java.time.Instant;

public record ModerationLogResponse(
        Long id, String action, String reason, String components, Long moderatorId, Instant createdAt) {}
