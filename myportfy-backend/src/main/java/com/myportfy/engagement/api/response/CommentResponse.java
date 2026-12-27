package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import java.time.Instant;
import java.util.List;

public record CommentResponse(
        java.util.UUID publicId,
        java.util.UUID postPublicId,
        java.util.UUID parentPublicId,
        int depth,
        String content,
        String imageUrl,
        AuthorResponse author,
        Instant createdAt,
        Instant editedAt,
        boolean deleted,
        long replyCount,
        int reactionCount,
        boolean reactedByMe,
        String myReaction,
        List<ReactionSummary> reactionSummary,
        ReplyTo replyTo,
        boolean hidden) {

    /**
     * A quem esta resposta responde (#606): username do autor
     * respondido e publicId do comentário respondido. Só em
     * respostas; a árvore aninhada saiu da resposta do feed — o
     * fio inteiro vem plano pelo endpoint de respostas, e a raiz
     * carrega só o replyCount do fio.
     */
    public record ReplyTo(String username, java.util.UUID publicId) {}
}
