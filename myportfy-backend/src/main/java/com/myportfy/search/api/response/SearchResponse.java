package com.myportfy.search.api.response;

import com.myportfy.content.api.response.PostResponse;

/**
 * Resultado da busca por seção. Sem o eco do termo (#926): quem
 * chamou já o tem — o cliente descarta o campo e lê só a seção.
 * Postagens viajam no {@code PostResponse} do feed (#1141): a
 * tela da busca monta o mesmo componente, então a forma é a
 * mesma, sem DTO paralelo.
 */
public record SearchResponse(
        SearchPage<UserResult> users, SearchPage<PostResponse> posts, SearchPage<PortfolioResult> portfolios) {}
