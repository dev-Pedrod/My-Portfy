package com.myportfy.notification.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.notification.domain.NotificationType;
import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID publicId,
        NotificationType type,
        AuthorResponse actor,
        int actorCount,
        UUID postPublicId,
        String postTitle,
        UUID commentPublicId,
        boolean read,
        Instant createdAt) {}
