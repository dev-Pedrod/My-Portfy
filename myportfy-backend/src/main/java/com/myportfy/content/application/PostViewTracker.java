package com.myportfy.content.application;

import com.myportfy.content.infrastructure.PostViewRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;

/**
 * Porta pública do módulo content para o registro de visualizações
 * e profundidade (#621): outros módulos (engagement) chamam esta
 * fachada de aplicação, nunca o repositório de infraestrutura —
 * a fronteira entre módulos só expõe a camada de aplicação.
 */
@Service
public class PostViewTracker {

    private final PostViewRepository views;

    public PostViewTracker(PostViewRepository views) {
        this.views = views;
    }

    /** Reagiu/desreagiu: ajusta a flag da pessoa e o delta da escada. */
    public void reacted(long userId, long postId, boolean reacted) {
        views.markReacted(userId, postId, reacted, Instant.now());
    }

    /** Comentário criado/apagado: a flag segue o estado vivo dos comentários da pessoa. */
    public void commentChanged(long userId, long postId) {
        views.syncCommented(userId, postId, Instant.now());
    }

    /** Salvou/dessalvou: ajusta a flag da pessoa e o delta da escada. */
    public void saved(long userId, long postId, boolean saved) {
        views.markSaved(userId, postId, saved, Instant.now());
    }
}
