package com.myportfy.content.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/**
 * Post salvo por IDs, sem associação JPA: escrita e leitura são SQL
 * nativo por ID (FavoriteRepository). A entidade existe para o
 * schema de teste (create-drop) e a validação contra a V33.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "post_favorite")
@IdClass(PostFavorite.Key.class)
public class PostFavorite {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Id
    @Column(name = "post_id", nullable = false)
    private Long postId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public static class Key implements Serializable {
        private Long userId;
        private Long postId;

        public Key() {
        }

        public Key(Long userId, Long postId) {
            this.userId = userId;
            this.postId = postId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Key key)) return false;
            return Objects.equals(userId, key.userId)
                    && Objects.equals(postId, key.postId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, postId);
        }
    }
}
