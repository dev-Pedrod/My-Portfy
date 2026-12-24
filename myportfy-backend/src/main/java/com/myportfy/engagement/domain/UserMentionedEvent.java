package com.myportfy.engagement.domain;

import java.util.List;

/**
 * Usuários mencionados num post (commentId nulo) ou comentário.
 * parentAuthorId é o autor do comentário respondido quando o
 * comentário é resposta (#606): ele recebe só COMMENT_REPLY, e o
 * listener de menções suprime a MENTION para ele — nenhuma query
 * nova, o campo viaja no evento.
 */
public record UserMentionedEvent(
        Long postId, Long commentId, Long actorId, List<Long> mentionedUserIds, Long parentAuthorId) {}
