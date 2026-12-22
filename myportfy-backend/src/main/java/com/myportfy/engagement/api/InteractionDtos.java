package com.myportfy.engagement.api;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.notification.domain.NotificationType;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class InteractionDtos {
    private InteractionDtos() {}

    public record ReactionRequest(String type) {}

    public record ReactionResponse(Long postId, int reactionCount, boolean reactedByMe, ReactionType type) {}

    public record ReactionUserDto(UserResponse user, ReactionType type, Instant createdAt) {}

    public record CommentRequest(@Size(max = 2000) String content, Long parentId, String imageUrl) {}

    public record CommentUpdateRequest(@NotBlank @Size(max = 2000) String content) {}

    public record CommentDto(
            Long id,
            Long postId,
            Long parentId,
            int depth,
            String content,
            String imageUrl,
            UserResponse author,
            Instant createdAt,
            Instant editedAt,
            boolean deleted,
            long replyCount,
            int reactionCount,
            boolean reactedByMe,
            String myReactionType,
            List<String> reactionTypes,
            List<CommentDto> replies,
            boolean hidden) {}

    public record NotificationDto(
            Long id,
            NotificationType type,
            UserResponse actor,
            int actorCount,
            Long postId,
            String postTitle,
            Long commentId,
            boolean read,
            Instant createdAt) {}

    public record CommentReactionResponse(Long commentId, int reactionCount, boolean reactedByMe, ReactionType type) {}

    public record CursorPage<T>(List<T> items, String nextCursor) {}

    public record UnreadCount(long unread) {}
}
