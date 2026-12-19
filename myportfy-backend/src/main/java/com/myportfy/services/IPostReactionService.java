package com.myportfy.services;
import com.myportfy.dto.interaction.InteractionDtos.*;
public interface IPostReactionService {
 ReactionResponse react(Long postId,String type);
 ReactionResponse unreact(Long postId,String type);
 CursorPage<ReactionUserDto> list(Long postId,String cursor,Integer limit);
}
