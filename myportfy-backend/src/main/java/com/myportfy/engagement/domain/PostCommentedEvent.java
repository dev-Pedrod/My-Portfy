package com.myportfy.engagement.domain;

public record PostCommentedEvent(Long postId, Long commentId, Long actorId, Long postAuthorId, Long parentAuthorId) {}
