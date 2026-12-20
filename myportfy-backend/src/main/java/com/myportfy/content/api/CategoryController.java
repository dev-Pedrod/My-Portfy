package com.myportfy.content.api;

import com.myportfy.content.domain.Category;
import com.myportfy.content.api.CategoryDto;
import com.myportfy.content.application.CategoryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/categories")
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping("")
    public ResponseEntity<Page<CategoryDto>> getAll(Pageable pageable) {
        return ResponseEntity.ok(categoryService.findAll(pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CategoryDto> getById(@PathVariable Long id) {
        return ResponseEntity.ok(CategoryMapper.toDto(categoryService.findById(id)));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("")
    public ResponseEntity<Void> createCategory(@Valid @RequestBody CategoryDto object) {
        Category newObject = CategoryMapper.toEntity(object);
        categoryService.create(newObject);
        return ResponseEntity.created(ServletUriComponentsBuilder
                .fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(newObject.getId())
                .toUri()).build();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public  ResponseEntity<Void> updateCategory(@Valid @RequestBody CategoryDto object, @PathVariable Long id){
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
    public ResponseEntity<List<CategoryDto>> getByName(@PathVariable String name) {
        return ResponseEntity.ok(categoryService.findByName(name)
                .stream()
                .map(CategoryDto::new)
                .collect(Collectors.toList()));
    }
}
