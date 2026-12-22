package com.myportfy.moderation.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Confiança do denunciante, aprendida das decisões do moderador. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "reporter_reputation")
public class ReporterReputation {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "trust_score", nullable = false, precision = 4, scale = 3)
    private BigDecimal trustScore;

    @Column(name = "actioned_count", nullable = false)
    private int actionedCount;

    @Column(name = "dismissed_count", nullable = false)
    private int dismissedCount;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
