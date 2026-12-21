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
 * Bloqueio bilateral por IDs, sem associação JPA: escrita e leitura
 * são SQL nativo por ID (BlockMuteRepository). A entidade existe
 * para o schema de teste (create-drop) e a validação do Hibernate
 * contra a V31.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_block")
@IdClass(UserBlock.Key.class)
@Check(constraints = "blocker_id <> blocked_id")
public class UserBlock {

    @Id
    @Column(name = "blocker_id", nullable = false)
    private Long blockerId;

    @Id
    @Column(name = "blocked_id", nullable = false)
    private Long blockedId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public static class Key implements Serializable {
        private Long blockerId;
        private Long blockedId;

        public Key() {
        }

        public Key(Long blockerId, Long blockedId) {
            this.blockerId = blockerId;
            this.blockedId = blockedId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Key key)) return false;
            return Objects.equals(blockerId, key.blockerId)
                    && Objects.equals(blockedId, key.blockedId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(blockerId, blockedId);
        }
    }
}
