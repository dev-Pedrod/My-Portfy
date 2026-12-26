package com.myportfy.search.api.controller;

import com.myportfy.search.api.response.SearchResponse;
import com.myportfy.search.application.SearchService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Busca global autenticada: GET /search?q=&type=all|users|posts|portfolios&page=&size= */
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
            @RequestParam(required = false, defaultValue = "10") int size) {
        SearchService.Type parsed;
        try {
            parsed = SearchService.Type.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            parsed = SearchService.Type.ALL;
        }
        return ResponseEntity.ok(service.search(q, parsed, page, size));
    }
}
