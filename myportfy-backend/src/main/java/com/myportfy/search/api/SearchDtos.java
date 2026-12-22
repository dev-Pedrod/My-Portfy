package com.myportfy.search.api;

import java.time.LocalDateTime;
import java.util.List;

/** DTOs de leitura da busca global (somente dados públicos). */
public final class SearchDtos {
    private SearchDtos() {}

    /**
     * Pagina sem COUNT: {@code hasNext} vem de buscar size+1 linhas.
     * Total de resultados nao e exibido e custava 1 query por tipo.
     */
    public record PageDto<T>(List<T> content, int page, int size, boolean hasNext) {
        public static <T> PageDto<T> empty(int page, int size) {
            return new PageDto<>(List.of(), page, size, false);
        }
    }

    public record UserResult(
            Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            String headline,
            boolean followedByMe,
            boolean mutedByMe,
            boolean blockedByMe) {}

    public record PostResult(
            Long id,
            String title,
            String content,
            String imageURL,
            String authorUsername,
            String authorFullName,
            String authorProfilePictureURL,
            List<String> categories,
            int reactionCount,
            int commentCount,
            LocalDateTime createdAt) {}

    public record PortfolioResult(
            Long id, String username, String displayName, String headline, String bio, String photoUrl) {}

    public record SearchResponse(
            String query, PageDto<UserResult> users, PageDto<PostResult> posts, PageDto<PortfolioResult> portfolios) {}
}
