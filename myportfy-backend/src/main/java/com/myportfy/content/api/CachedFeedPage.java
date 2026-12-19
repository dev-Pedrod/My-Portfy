package com.myportfy.content.api;

import java.util.List;

/** Página do feed público como vai para o cache distribuído. */
public record CachedFeedPage(List<PostGetDto> content, long totalElements) {
}
