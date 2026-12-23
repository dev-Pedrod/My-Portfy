package com.myportfy.engagement.application;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.shared.domain.InteractionException;
import org.springframework.stereotype.Component;

/**
 * Regras do alvo compartilhadas pelas reações de post e de
 * comentário: parse do tipo (vazio é o padrão LIGHTNING), busca do
 * post com o 404 padrão e a visibilidade de post oculto pela
 * moderação (inexistente para quem não é o autor).
 */
@Component
class ReactionSupport {

    private final PostRepository posts;

    ReactionSupport(PostRepository posts) {
        this.posts = posts;
    }

    ReactionType parseType(String type) {
        if (type == null || type.isBlank()) return ReactionType.LIGHTNING;
        try {
            return ReactionType.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw InteractionException.unprocessable("INVALID_REACTION_TYPE", "Tipo de reação inválido.");
        }
    }

    Post requirePost(Long id) {
        return posts.findById(id)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
    }

    // Lock na linha do post durante reagir/desreagir: a corrida do mesmo
    // usuario vira sequencial e a segunda chamada so troca o tipo (ou
    // nao faz nada), sem dobrar contador nem estourar a unique.
    Post requirePostForUpdate(Long id) {
        return posts.findByIdForUpdate(id)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
    }

    /** Oculto pela moderação é inexistente para quem não é o autor. */
    void requirePostVisible(Post post, Long userId) {
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(userId))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
    }
}
