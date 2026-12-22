package com.myportfy.search.api.response;

import java.time.LocalDateTime;
import java.util.List;

public record PostResult(
        Long id,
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
