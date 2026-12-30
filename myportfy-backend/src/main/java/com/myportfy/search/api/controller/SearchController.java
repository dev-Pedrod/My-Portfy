package com.myportfy.search.api.controller;

import com.myportfy.search.api.request.SearchFilters;
import com.myportfy.search.api.response.SearchResponse;
import com.myportfy.search.application.SearchService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Busca global autenticada: GET /search?q=&type=all|users|posts|portfolios&page=&size=,
 * com os filtros e a ordenação da #1144 (sort, categoryId e hasPhoto
 * das postagens; onlyWithPortfolio e onlyNotFollowing dos usuários).
 */
@RestController
@RequestMapping("/search")
public class SearchController {

    private final SearchService service;

    public SearchController(SearchService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<SearchResponse> search(
            @RequestParam(name = "q", required = false, defaultValue = "") String q,
            @RequestParam(required = false, defaultValue = "all") String type,
            @RequestParam(required = false, defaultValue = "0") int page,
            @RequestParam(required = false, defaultValue = "10") int size,
            @RequestParam(required = false, defaultValue = "relevance") String sort,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false, defaultValue = "false") boolean hasPhoto,
            @RequestParam(required = false, defaultValue = "false") boolean onlyWithPortfolio,
            @RequestParam(required = false, defaultValue = "false") boolean onlyNotFollowing) {
        SearchService.Type parsed;
        try {
            parsed = SearchService.Type.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            parsed = SearchService.Type.ALL;
        }
        SearchFilters filters = new SearchFilters(
                SearchFilters.Sort.parse(sort), categoryId, hasPhoto, onlyWithPortfolio, onlyNotFollowing);
        return ResponseEntity.ok(service.search(q, parsed, page, size, filters));
    }
}
