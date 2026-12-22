package com.myportfy.search.application;

import com.myportfy.search.api.SearchDtos.PageDto;
import com.myportfy.search.api.SearchDtos.SearchResponse;
import com.myportfy.search.infrastructure.SearchRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Busca global no servidor: usuários, postagens e portfólios.
 * Termo curto demais retorna vazio (evita varredura por 1 caractere);
 * tamanho de página limitado. Somente dados públicos são projetados.
 */
@Service
public class SearchService {

    public enum Type {
        ALL,
        USERS,
        POSTS,
        PORTFOLIOS
    }

    private final SearchRepository repository;
    private final com.myportfy.authentication.application.CurrentUserProvider currentUser;

    public SearchService(
            SearchRepository repository, com.myportfy.authentication.application.CurrentUserProvider currentUser) {
        this.repository = repository;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public SearchResponse search(String rawQuery, Type type, int page, int size) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);
        if (query.length() < 2) {
            return new SearchResponse(
                    query,
                    PageDto.empty(safePage, safeSize),
                    PageDto.empty(safePage, safeSize),
                    PageDto.empty(safePage, safeSize));
        }
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return new SearchResponse(
                query,
                type == Type.ALL || type == Type.USERS
                        ? repository.searchUsers(query, safePage, safeSize, viewerId)
                        : PageDto.empty(safePage, safeSize),
                type == Type.ALL || type == Type.POSTS
                        ? repository.searchPosts(query, safePage, safeSize, viewerId)
                        : PageDto.empty(safePage, safeSize),
                type == Type.ALL || type == Type.PORTFOLIOS
                        ? repository.searchPortfolios(query, safePage, safeSize, viewerId)
                        : PageDto.empty(safePage, safeSize));
    }
}
