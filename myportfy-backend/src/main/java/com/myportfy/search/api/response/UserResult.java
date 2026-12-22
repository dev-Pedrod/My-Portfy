package com.myportfy.search.api.response;

public record UserResult(
        Long id,
        String username,
        String fullName,
        String profilePictureURL,
        String gender,
        String headline,
        boolean followedByMe,
        boolean mutedByMe,
        boolean blockedByMe) {}
