package com.myportfy.mappers;

import com.myportfy.domain.Category;
import com.myportfy.dto.category.CategoryDto;

public final class CategoryMapper {

    private CategoryMapper() {
    }

    public static CategoryDto toDto(Category category) {
        return category == null ? null : new CategoryDto(category);
    }
}
