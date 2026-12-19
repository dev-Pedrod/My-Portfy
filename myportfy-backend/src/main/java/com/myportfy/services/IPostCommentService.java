package com.myportfy.services;
import com.myportfy.dto.interaction.InteractionDtos.*;
public interface IPostCommentService {
 CursorPage<CommentDto> roots(Long postId,String cursor,Integer limit,String sort);
 CommentReactionResponse react(Long postId,Long commentId,String type);
 CommentReactionResponse unreact(Long postId,Long commentId);
 String uploadImage(org.springframework.web.multipart.MultipartFile file);
 CursorPage<CommentDto> replies(Long postId,Long commentId,String cursor,Integer limit);
 CommentDto create(Long postId,CommentRequest request);
 CommentDto update(Long postId,Long commentId,CommentUpdateRequest request);
 void delete(Long postId,Long commentId);
}
