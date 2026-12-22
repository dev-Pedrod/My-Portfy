package com.myportfy.notification.api.response;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.notification.domain.NotificationType;
import java.time.Instant;

public record NotificationResponse(
        Long id,
        NotificationType type,
        UserResponse actor,
        int actorCount,
        Long postId,
        String postTitle,
        Long commentId,
        boolean read,
        Instant createdAt) {}
