package com.myportfy.content.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

/**
 * Visualização de um post por uma pessoa (#621): o fato da exibição
 * na tela e o estado atual das interações dela com o post, que
 * alimenta a escada de profundidade do score. Escrita e leitura são
 * SQL nativo por ID (PostViewRepository); a entidade existe para o
 * schema de teste (create-drop) e a validação contra a V48.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "post_view")
@IdClass(PostView.Key.class)
public class PostView {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Id
    @Column(name = "post_id", nullable = false)
    private Long postId;

    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean reacted;

    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean commented;

    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean saved;

    /** Já interagiu alguma vez (histórico: nunca volta a false). */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean interacted;

    @Column(name = "viewed_at", nullable = false, updatable = false)
    private Instant viewedAt;

    @Column(name = "return_count", nullable = false)
    @ColumnDefault("0")
    private int returnCount;

    @Column(name = "last_return_at")
    private Instant lastReturnAt;

    public static class Key implements Serializable {
        private Long userId;
        private Long postId;

        public Key() {}

        public Key(Long userId, Long postId) {
            this.userId = userId;
            this.postId = postId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Key key)) return false;
            return Objects.equals(userId, key.userId) && Objects.equals(postId, key.postId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, postId);
        }
    }
}
