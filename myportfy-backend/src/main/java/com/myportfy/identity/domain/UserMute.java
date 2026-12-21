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
 * Silêncio unilateral por IDs, sem associação JPA: escrita e leitura
 * são SQL nativo por ID (BlockMuteRepository). A entidade existe
 * para o schema de teste (create-drop) e a validação do Hibernate
 * contra a V31. {@code expiresAt} nulo = permanente; expiração é
 * resolvida na query, sem job de limpeza.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_mute")
@IdClass(UserMute.Key.class)
@Check(constraints = "muter_id <> muted_id")
public class UserMute {

    @Id
    @Column(name = "muter_id", nullable = false)
    private Long muterId;

    @Id
    @Column(name = "muted_id", nullable = false)
    private Long mutedId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "expires_at")
    private Instant expiresAt;

    public static class Key implements Serializable {
        private Long muterId;
        private Long mutedId;

        public Key() {
        }

        public Key(Long muterId, Long mutedId) {
            this.muterId = muterId;
            this.mutedId = mutedId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Key key)) return false;
            return Objects.equals(muterId, key.muterId)
                    && Objects.equals(mutedId, key.mutedId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(muterId, mutedId);
        }
    }
}
