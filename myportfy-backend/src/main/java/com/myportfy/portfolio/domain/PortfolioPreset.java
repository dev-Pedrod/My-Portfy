package com.myportfy.portfolio.domain;

import com.myportfy.identity.domain.User;
import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Seção salva pelo usuário como preset reutilizável da biblioteca. */
@Entity(name = "_portfolio_preset")
@Getter
@Setter
@NoArgsConstructor
public class PortfolioPreset extends DomainEntity {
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
