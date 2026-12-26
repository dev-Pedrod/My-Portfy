package com.myportfy.search.api.response;

import java.util.List;
import java.util.UUID;

public record PostResult(
        UUID publicId,
        String title,
        String content,
        String authorUsername,
        String authorFullName,
        String authorProfilePictureURL,
        List<String> categories,
        int reactionCount,
        int commentCount) {}
