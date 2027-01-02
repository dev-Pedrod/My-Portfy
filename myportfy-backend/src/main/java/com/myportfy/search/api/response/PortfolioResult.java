package com.myportfy.search.api.response;

public record PortfolioResult(
        java.util.UUID publicId, String username, String displayName, String headline, String bio, String photoUrl) {}
