package com.myportfy.account.api.response;

/**
 * Sugestão de @menção no editor: só o que o dropdown mostra —
 * identidade e nome, sem avatar (o dropdown não o renderiza, #926).
 */
public record UserSuggestionResponse(java.util.UUID publicId, String username, String fullName) {}
