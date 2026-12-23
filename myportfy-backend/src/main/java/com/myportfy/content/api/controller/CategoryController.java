package com.myportfy.content.api.controller;

import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.application.CategoryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Categorias: só a listagem pública, que é o que o front consome
 * (seletor de categoria do feed/publicação). Leitura por id/nome e
 * a escrita ADMIN foram removidas na #500: sem chamador no front,
 * tráfego zero e o catálogo é gerido por migration (seed da V3).
 */
@RestController
@RequestMapping("/categories")
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping("")
    public ResponseEntity<Page<CategoryResponse>> getAll(Pageable pageable) {
        return ResponseEntity.ok(categoryService.findAll(pageable));
    }
}
