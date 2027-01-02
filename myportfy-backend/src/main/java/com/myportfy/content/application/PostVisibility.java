package com.myportfy.content.application;

import com.myportfy.content.domain.Post;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.domain.ObjectNotFoundException;

/** Regras de visibilidade de post ocultado pela moderação. */
final class PostVisibility {

    private PostVisibility() {}

    // Post ocultado pela moderação não é editável pelo autor: editar
    // mudaria o conteúdo sob análise e ele voltaria sem nova revisão
    // ao ser restaurado. Admin mantém acesso para moderar.
    // Oculto de terceiro é inexistente (404 genérico, igual ao id
    // que não existe): 403/409 aqui viraria oráculo de existência.
    static void requireNotHiddenFromStranger(Post post, Long userId, boolean admin) {
        if (!admin && post.getHiddenAt() != null && !post.getAuthor().getId().equals(userId)) {
            throw new ObjectNotFoundException("Nenhuma postagem encontrada...");
        }
    }

    static void requireNotHidden(Post post, boolean admin) {
        if (!admin && post.getHiddenAt() != null) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "POST_HIDDEN_BY_MODERATION",
                    "Esta publicação está oculta pela moderação e não pode ser editada.");
        }
    }
}
