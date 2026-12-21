package com.myportfy.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/**
 * Relação seguidor -> seguido por IDs, sem associação JPA: escrita e
 * leitura são SQL nativo por ID (FollowRepository), sem carregar
 * entidade nem coleção no User. A entidade existe para o schema de
 * teste (create-drop) e a validação do Hibernate contra a V30.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_follow")
@IdClass(UserFollow.Key.class)
@Check(constraints = "follower_id <> following_id")
public class UserFollow {

    @Id
    @Column(name = "follower_id", nullable = false)
    private Long followerId;

    @Id
    @Column(name = "following_id", nullable = false)
    private Long followingId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public static class Key implements Serializable {
        private Long followerId;
        private Long followingId;

        public Key() {
        }

        public Key(Long followerId, Long followingId) {
            this.followerId = followerId;
            this.followingId = followingId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Key key)) return false;
            return Objects.equals(followerId, key.followerId)
                    && Objects.equals(followingId, key.followingId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(followerId, followingId);
        }
    }
}
