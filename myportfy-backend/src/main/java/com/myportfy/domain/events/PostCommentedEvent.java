package com.myportfy.domain.events;
public record PostCommentedEvent(Long postId,Long commentId,Long actorId,Long postAuthorId,Long parentAuthorId) {}
