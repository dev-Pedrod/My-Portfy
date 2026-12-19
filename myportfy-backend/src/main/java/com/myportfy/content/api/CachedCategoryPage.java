package com.myportfy.content.api;

import java.util.List;

/** Página de categorias como vai para o cache distribuído. */
public record CachedCategoryPage(List<CategoryDto> content, long totalElements) {
}
