package com.myportfy.search.api.response;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record PostResult(
        Long id,
        UUID publicId,
        String title,
        String content,
        String imageURL,
        String authorUsername,
        String authorFullName,
        String authorProfilePictureURL,
        List<String> categories,
        int reactionCount,
        int commentCount,
        LocalDateTime createdAt) {}
