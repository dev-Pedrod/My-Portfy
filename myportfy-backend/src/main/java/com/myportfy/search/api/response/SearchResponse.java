package com.myportfy.search.api.response;

public record SearchResponse(
        String query,
        SearchPage<UserResult> users,
        SearchPage<PostResult> posts,
        SearchPage<PortfolioResult> portfolios) {}
