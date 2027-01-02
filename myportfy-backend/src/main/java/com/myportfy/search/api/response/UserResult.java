package com.myportfy.search.api.response;

public record UserResult(
        java.util.UUID publicId,
        String username,
        String fullName,
        String profilePictureURL,
        String gender,
        String avatarChoice,
        String headline,
        boolean followedByMe,
        boolean mutedByMe,
        boolean blockedByMe) {}
