package com.myportfy.content.api.response;

import java.util.List;

/**
 * Primeira pagina do feed como vai para o cache distribuido: pagina
 * base SEM dado pessoal (reactedByMe sempre falso), valendo para
 * anonimo e logado. O cursor da proxima pagina viaja junto.
 */
public record CachedFeedPage(List<PostResponse> content, String nextCursor) {}
