package com.myportfy.search.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.search.api.response.SearchPage;
import com.myportfy.search.api.response.SearchResponse;
import com.myportfy.search.infrastructure.SearchRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Busca global no servidor: usuários, postagens e portfólios.
 * Termo com menos de 3 caracteres retorna vazio, sem tocar o banco:
 * com 2 caracteres o índice trigram tem seletividade péssima e a
 * busca curta é justamente a que mais varre (#839). Tamanho de
 * página limitado. Somente dados públicos são projetados.
 */
@Service
public class SearchService {

    /** Termo mínimo da busca; o front espelha a mesma regra (#839). */
    static final int MIN_QUERY_LENGTH = 3;

    public enum Type {
        ALL,
        USERS,
        POSTS,
        PORTFOLIOS
    }

    private final SearchRepository repository;
    private final CurrentUserProvider currentUser;

    public SearchService(SearchRepository repository, CurrentUserProvider currentUser) {
        this.repository = repository;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public SearchResponse search(String rawQuery, Type type, int page, int size) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);
        if (query.length() < MIN_QUERY_LENGTH) {
            return new SearchResponse(
                    query,
                    SearchPage.empty(safePage, safeSize),
                    SearchPage.empty(safePage, safeSize),
                    SearchPage.empty(safePage, safeSize));
        }
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return new SearchResponse(
                query,
                type == Type.ALL || type == Type.USERS
                        ? repository.searchUsers(query, safePage, safeSize, viewerId)
                        : SearchPage.empty(safePage, safeSize),
                type == Type.ALL || type == Type.POSTS
                        ? repository.searchPosts(query, safePage, safeSize, viewerId)
                        : SearchPage.empty(safePage, safeSize),
                type == Type.ALL || type == Type.PORTFOLIOS
                        ? repository.searchPortfolios(query, safePage, safeSize, viewerId)
                        : SearchPage.empty(safePage, safeSize));
    }
}
