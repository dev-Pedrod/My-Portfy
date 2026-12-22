package com.myportfy.content.api.controller;

import com.myportfy.content.api.request.CategoryRequest;
import com.myportfy.content.api.response.CategoryMapper;
import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.application.CategoryService;
import com.myportfy.content.domain.Category;
import jakarta.validation.Valid;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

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

    @GetMapping("/{id}")
    public ResponseEntity<CategoryResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(categoryService.findResponseById(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("")
    public ResponseEntity<Void> createCategory(@Valid @RequestBody CategoryRequest object) {
        Category newObject = CategoryMapper.toEntity(object);
        categoryService.create(newObject);
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                        .path("/{id}")
                        .buildAndExpand(newObject.getId())
                        .toUri())
                .build();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public ResponseEntity<Void> updateCategory(@Valid @RequestBody CategoryRequest object, @PathVariable Long id) {
        object.setId(id);
        categoryService.update(CategoryMapper.toEntity(object));
        return ResponseEntity.ok().build();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id) {
        categoryService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/by-name/{name}")
    public ResponseEntity<List<CategoryResponse>> getByName(@PathVariable String name) {
        return ResponseEntity.ok(categoryService.findByName(name).stream()
                .map(CategoryResponse::new)
                .collect(Collectors.toList()));
    }
}
