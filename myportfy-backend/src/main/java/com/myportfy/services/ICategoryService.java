package com.myportfy.services;

import com.myportfy.domain.Category;
import com.myportfy.dto.category.CategoryDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

/** Categorias de posts. Interface só com operações reais (ISP). */
public interface ICategoryService {
    Page<CategoryDto> findAll(Pageable pageable);
    Category findById(Long id);
    boolean create(Category object);
    Category update(Category object);
    void delete(Long id);
    List<Category> findByName(String name);
    List<Category> findAllById(List<Long> categoriesIds);
    void updateAllCategories(List<Category> objects);
    /** Categoria base ("Geral"): busca por nome e cria se ainda nao existir. */
    Category findOrCreateBaseCategory();
}
