package com.myportfy.content.api.response;

import com.myportfy.content.domain.Category;

public final class CategoryMapper {

    private CategoryMapper() {}

    public static CategoryResponse toResponse(Category category) {
        return category == null ? null : new CategoryResponse(category);
    }
}
