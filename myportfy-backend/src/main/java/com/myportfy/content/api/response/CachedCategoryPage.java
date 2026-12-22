package com.myportfy.content.api.response;

import java.util.List;

/** Página de categorias como vai para o cache distribuído. */
public record CachedCategoryPage(List<CategoryResponse> content, long totalElements) {}
