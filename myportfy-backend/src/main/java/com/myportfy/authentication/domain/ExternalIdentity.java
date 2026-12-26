package com.myportfy.authentication.domain;

import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * Vínculo entre uma conta e uma identidade de provedor externo. A
 * chave é (provider, providerUserId), o id estável do provedor —
 * nunca o e-mail, que muda. Nenhum token do provedor é guardado:
 * ele é usado uma vez no callback e descartado.
 */
@Getter
@Setter
@Entity
@Table(
        name = "external_identity",
        uniqueConstraints = {
            @UniqueConstraint(
                    name = "external_identity_provider_user_key",
                    columnNames = {"provider", "provider_user_id"}),
            @UniqueConstraint(
                    name = "external_identity_provider_account_key",
                    columnNames = {"provider", "user_id"})
        })
public class ExternalIdentity extends DomainEntity {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExternalProvider provider;

    @Column(name = "provider_user_id", nullable = false)
    private String providerUserId;

    @Column(name = "email_at_link")
    private String emailAtLink;

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified;

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;

    public ExternalIdentity() {
        super();
    }

    public ExternalIdentity(
            Long userId,
            ExternalProvider provider,
            String providerUserId,
            String emailAtLink,
            boolean emailVerified,
            LocalDateTime lastLoginAt) {
        super();
        this.userId = userId;
        this.provider = provider;
        this.providerUserId = providerUserId;
        this.emailAtLink = emailAtLink;
        this.emailVerified = emailVerified;
        this.lastLoginAt = lastLoginAt;
    }
}
