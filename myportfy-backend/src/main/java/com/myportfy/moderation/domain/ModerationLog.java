package com.myportfy.moderation.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Log de ações de moderação (humano, sombra e automáticas). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "moderation_log")
public class ModerationLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "case_id", nullable = false)
    private Long caseId;

    @Column(name = "moderator_id")
    private Long moderatorId;

    @Column(nullable = false, length = 32)
    private String action;

    @Column(length = 1000)
    private String reason;

    @Column(columnDefinition = "TEXT")
    private String components;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
