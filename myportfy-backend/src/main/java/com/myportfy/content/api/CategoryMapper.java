package com.myportfy.content.api;

import com.myportfy.content.domain.Category;
import com.myportfy.content.api.CategoryDto;

public final class CategoryMapper {

    private CategoryMapper() {
    }

    public static CategoryDto toDto(Category category) {
        return category == null ? null : new CategoryDto(category);
    }
}
