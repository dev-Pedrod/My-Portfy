package com.myportfy.social.api.response;

import java.time.Instant;
import java.util.List;

/** DTOs de seguidores/seguindo: só dado público, sem e-mail. */
public final class FollowResponses {
    private FollowResponses() {}

    /** Estado após seguir/deixar de seguir, para o front reconciliar. */
    public record FollowState(String username, boolean followedByMe, long followerCount) {}

    /** Pessoa da lista, com o estado de quem está olhando. */
    public record FollowUserResponse(
            java.util.UUID publicId,
            @com.fasterxml.jackson.annotation.JsonIgnore Long id,
            String username,
            String fullName,
            String profilePictureURL,
            String gender,
            boolean followedByMe,
            Instant followedAt,
            boolean mutedByMe,
            boolean blockedByMe) {}

    /** Página keyset sem COUNT: nextCursor null = acabou. */
    public record FollowPage(List<FollowUserResponse> items, String nextCursor) {}
}
