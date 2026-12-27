package com.myportfy.search.api.response;

/**
 * Resultado da busca por seção. Sem o eco do termo (#926): quem
 * chamou já o tem — o cliente descarta o campo e lê só a seção.
 */
public record SearchResponse(
        SearchPage<UserResult> users, SearchPage<PostResult> posts, SearchPage<PortfolioResult> portfolios) {}
