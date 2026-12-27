package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import java.time.Instant;
import java.util.List;

/**
 * Comentário exibido (raízes, fio, destaque e escrita). Só o que as
 * telas leem (#926): o post dono é o da própria rota — {@code
 * postPublicId} não viaja aqui — e o estado da minha reação é o {@code
 * myReaction} (o booleano derivado não viaja).
 */
public record CommentResponse(
        java.util.UUID publicId,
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
        String myReaction,
        List<ReactionSummary> reactionSummary,
        ReplyTo replyTo,
        boolean hidden) {

    /**
     * A quem esta resposta responde (#606): só o username do autor
     * respondido — o salto para o comentário usa o {@code
     * parentPublicId} do próprio item. Só em respostas; a árvore
     * aninhada saiu da resposta do feed — o fio inteiro vem plano
     * pelo endpoint de respostas, e a raiz carrega só o replyCount
     * do fio.
     */
    public record ReplyTo(String username) {}
}
