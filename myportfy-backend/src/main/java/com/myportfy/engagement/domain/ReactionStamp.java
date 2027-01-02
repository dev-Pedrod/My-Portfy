package com.myportfy.engagement.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
 * Carimbo da última ação de reação de uma pessoa num alvo (#787):
 * o desempate anti-ressurreição do lote. Escrita e leitura são SQL
 * nativo por ID (ReactionBatchRepository); a entidade existe para o
 * schema de teste (create-drop) e a validação contra a V53.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "reaction_stamp")
@IdClass(ReactionStamp.Key.class)
public class ReactionStamp {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Id
    @Enumerated(EnumType.STRING)
    @Column(name = "target_kind", nullable = false, length = 16)
    private ReactionTarget targetKind;

    @Id
    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "acted_at", nullable = false)
    private Instant actedAt;

    public static class Key implements Serializable {
        private Long userId;
        private ReactionTarget targetKind;
        private Long targetId;

        public Key() {}

        public Key(Long userId, ReactionTarget targetKind, Long targetId) {
            this.userId = userId;
            this.targetKind = targetKind;
            this.targetId = targetId;
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Key key)) return false;
            return Objects.equals(userId, key.userId)
                    && targetKind == key.targetKind
                    && Objects.equals(targetId, key.targetId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, targetKind, targetId);
        }
    }
}
