package com.myportfy.notification.api.response;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.notification.domain.NotificationType;
import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        Long id,
        NotificationType type,
        UserResponse actor,
        int actorCount,
        Long postId,
        UUID postPublicId,
        String postTitle,
        Long commentId,
        UUID commentPublicId,
        boolean read,
        Instant createdAt) {}
