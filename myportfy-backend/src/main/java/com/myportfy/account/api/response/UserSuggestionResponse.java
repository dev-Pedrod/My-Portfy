package com.myportfy.account.api.response;

/** Sugestão de @menção no editor: só o que o dropdown mostra. */
public record UserSuggestionResponse(
        java.util.UUID publicId, String username, String fullName, String profilePictureURL) {}
