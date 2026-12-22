package com.myportfy.search.api.response;

public record PortfolioResult(
        Long id, String username, String displayName, String headline, String bio, String photoUrl) {}
