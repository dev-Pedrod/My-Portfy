package com.myportfy.moderation.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Denúncia de post/comentário sem FK para o alvo: sobrevive à
 * exclusão do conteúdo, com snapshot do que foi denunciado.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "content_report")
public class ContentReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Identificador público (#757): é o endereço da denúncia nas
    // rotas da API (minhas denúncias/retirada); o id sequencial
    // interno nunca sai.
    @Column(name = "public_id", nullable = false, unique = true)
    private UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = UUID.randomUUID();
        }
    }

    @Column(name = "reporter_id", nullable = false)
    private Long reporterId;

    @Column(name = "case_id")
    private Long caseId;

    @Column(name = "target_type", nullable = false, length = 16)
    private String targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "target_author_id", nullable = false)
    private Long targetAuthorId;

    @Column(nullable = false, length = 32)
    private String reason;

    @Column(length = 1000)
    private String details;

    @Column(columnDefinition = "TEXT")
    private String snapshot;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "reviewer_id")
    private Long reviewerId;

    @Column(length = 32)
    private String resolution;
}
