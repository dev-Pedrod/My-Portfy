package com.myportfy.moderation.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Caso de moderação agrupando denúncias do mesmo alvo, com score de
 * risco e componentes gravados para a fila explicar a prioridade.
 * Escrita/leitura por SQL nativo (ModerationRepository); a entidade
 * existe para o schema de teste e validação contra a V34.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "moderation_case")
public class ModerationCase {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Identificador público (#1117): é o endereço do caso nas
    // rotas da fila de moderação; o id sequencial interno nunca
    // sai. A escrita é por SQL nativo (insertCase gera o UUID);
    // o @PrePersist cobre o schema de teste via JPA.
    @Column(name = "public_id", nullable = false, unique = true)
    private UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = UUID.randomUUID();
        }
    }

    @Column(name = "target_type", nullable = false, length = 16)
    private String targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "target_author_id", nullable = false)
    private Long targetAuthorId;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(name = "risk_score", nullable = false, precision = 8, scale = 2)
    private BigDecimal riskScore;

    @Column(name = "score_components", columnDefinition = "TEXT")
    private String scoreComponents;

    @Column(name = "distinct_reporters", nullable = false)
    private int distinctReporters;

    @Column(name = "first_reported_at", nullable = false)
    private Instant firstReportedAt;

    @Column(name = "last_reported_at", nullable = false)
    private Instant lastReportedAt;

    @Column(name = "sla_due_at")
    private Instant slaDueAt;

    @Column(name = "auto_hidden_at")
    private Instant autoHiddenAt;

    @Column(name = "shadow_would_hide", nullable = false)
    private boolean shadowWouldHide;
}
