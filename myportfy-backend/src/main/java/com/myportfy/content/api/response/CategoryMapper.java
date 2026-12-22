package com.myportfy.content.api.response;

import com.myportfy.content.api.request.CategoryRequest;
import com.myportfy.content.domain.Category;

public final class CategoryMapper {

    private CategoryMapper() {}

    public static Category toEntity(CategoryRequest request) {
        Category category = new Category(request.getName());
        category.setId(request.getId());
        return category;
    }

    public static CategoryResponse toResponse(Category category) {
        return category == null ? null : new CategoryResponse(category);
    }
}
