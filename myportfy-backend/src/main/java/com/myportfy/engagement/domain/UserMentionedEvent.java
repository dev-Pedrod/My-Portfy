package com.myportfy.engagement.domain;

import java.util.List;

/** Usuários mencionados num post (commentId nulo) ou comentário. */
public record UserMentionedEvent(Long postId, Long commentId, Long actorId,
                                 List<Long> mentionedUserIds) {}
