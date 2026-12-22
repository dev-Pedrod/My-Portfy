package com.myportfy.content.api;

import com.myportfy.content.domain.Category;

public final class CategoryMapper {

    private CategoryMapper() {}

    public static Category toEntity(CategoryDto dto) {
        Category category = new Category(dto.getName());
        category.setId(dto.getId());
        return category;
    }

    public static CategoryDto toDto(Category category) {
        return category == null ? null : new CategoryDto(category);
    }
}
