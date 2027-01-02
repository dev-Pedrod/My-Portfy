package com.myportfy.social.domain;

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

/**
 * Carimbo da última ação de seguir de uma pessoa sobre outra
 * (#791): o desempate anti-ressurreição do lote de seguir. Escrita
 * e leitura são SQL nativo por ID (FollowBatchRepository); a
 * entidade existe para o schema de teste (create-drop) e a
 * validação contra a V54.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "follow_stamp")
@IdClass(FollowStamp.Key.class)
public class FollowStamp {

    @Id
    @Column(name = "follower_id", nullable = false)
    private Long followerId;

    @Id
    @Column(name = "following_id", nullable = false)
    private Long followingId;

    @Column(name = "acted_at", nullable = false)
    private Instant actedAt;

    public static class Key implements Serializable {
        private Long followerId;
        private Long followingId;

        public Key() {}

        public Key(Long followerId, Long followingId) {
            this.followerId = followerId;
            this.followingId = followingId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Key key)) return false;
            return Objects.equals(followerId, key.followerId) && Objects.equals(followingId, key.followingId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(followerId, followingId);
        }
    }
}
