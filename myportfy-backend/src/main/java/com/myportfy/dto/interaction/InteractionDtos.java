package com.myportfy.dto.interaction;
import com.myportfy.domain.enums.NotificationType;
import com.myportfy.domain.enums.ReactionType;
import com.myportfy.dto.user.UserGetDto;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
public final class InteractionDtos {
 private InteractionDtos(){}
 public record ReactionRequest(String type) {}
 public record ReactionResponse(Long postId,int reactionCount,boolean reactedByMe,ReactionType type) {}
 public record ReactionUserDto(UserGetDto user,ReactionType type,Instant createdAt) {}
 public record CommentRequest(@Size(max=2000) String content,Long parentId,String imageUrl) {}
 public record CommentUpdateRequest(@NotBlank @Size(max=2000) String content) {}
 public record CommentDto(Long id,Long postId,Long parentId,int depth,String content,String imageUrl,UserGetDto author,Instant createdAt,Instant editedAt,boolean deleted,long replyCount,int reactionCount,boolean reactedByMe,String myReactionType,List<CommentDto> replies) {}
 public record NotificationDto(Long id,NotificationType type,UserGetDto actor,int actorCount,Long postId,String postTitle,Long commentId,boolean read,Instant createdAt) {}
 public record CommentReactionResponse(Long commentId,int reactionCount,boolean reactedByMe,ReactionType type) {}
 public record CursorPage<T>(List<T> items,String nextCursor) {}
 public record UnreadCount(long unread) {}
}
