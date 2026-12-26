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

    /**
     * Reações em lote (#787): transições de reação da pessoa em
     * vários posts num passe só — flags e escada em conjunto.
     */
    public void applyReactionStates(
            long userId,
            java.util.Collection<Long> ensuredPostIds,
            java.util.Collection<Long> newlyReactedIds,
            java.util.Collection<Long> unreactedIds) {
        views.applyReactionStates(userId, ensuredPostIds, newlyReactedIds, unreactedIds, Instant.now());
    }

    /** Comentário criado/apagado: a flag segue o estado vivo dos comentários da pessoa. */
    public void commentChanged(long userId, long postId) {
        views.syncCommented(userId, postId, Instant.now());
    }

    /** Salvou/dessalvou: ajusta a flag da pessoa e o delta da escada. */
    public void saved(long userId, long postId, boolean saved) {
        views.markSaved(userId, postId, saved, Instant.now());
    }

    /**
     * Desativação da conta (#833): reverte as contribuições da
     * pessoa nos posts de outros (contadores e score), na transação
     * de quem desativa.
     */
    public void reverseContributions(long userId) {
        views.reverseUserContributions(userId);
    }

    /**
     * Reativação dentro da janela (#833): restaura as contribuições
     * recomputando das linhas vigentes, na transação de quem reativa.
     */
    public void restoreContributions(long userId) {
        views.restoreUserContributions(userId);
    }
}
