package com.myportfy.search.api;

import java.time.LocalDateTime;
import java.util.List;

/** DTOs de leitura da busca global (somente dados públicos). */
public final class SearchDtos {
    private SearchDtos() {}

    public record PageDto<T>(List<T> content, long totalElements, int page, int size, int totalPages) {
        public static <T> PageDto<T> empty(int page, int size) {
            return new PageDto<>(List.of(), 0, page, size, 0);
        }
    }

    public record UserResult(Long id, String username, String fullName,
                             String profilePictureURL, String gender, String headline) {}

    public record PostResult(Long id, String title, String description, String content,
                             String imageURL, String authorUsername, String authorFullName,
                             String authorProfilePictureURL, List<String> categories,
                             int reactionCount, int commentCount, LocalDateTime createdAt) {}

    public record PortfolioResult(Long id, String username, String displayName,
                                  String headline, String bio, String photoUrl) {}

    public record SearchResponse(String query, PageDto<UserResult> users,
                                 PageDto<PostResult> posts, PageDto<PortfolioResult> portfolios) {}
}
