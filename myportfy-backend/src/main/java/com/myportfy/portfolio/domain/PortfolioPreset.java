package com.myportfy.portfolio.domain;

import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Seção salva pelo usuário como preset reutilizável da biblioteca. */
@Entity(name = "_portfolio_preset")
@Getter
@Setter
@NoArgsConstructor
public class PortfolioPreset extends DomainEntity {
    /** Identificador público opaco (#570): o id sequencial não sai da API. */
    @Column(name = "public_id", nullable = false, unique = true)
    private UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = UUID.randomUUID();
        }
    }

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false, length = 80)
    private String name;
    /** JSON da seção (estrutura e estilo), validado na escrita. */
    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload;

    public PortfolioPreset(User owner, String name, String payload) {
        this.owner = owner;
        this.name = name;
        this.payload = payload;
    }
}
