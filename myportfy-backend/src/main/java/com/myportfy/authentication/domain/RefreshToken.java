package com.myportfy.authentication.domain;

import static jakarta.persistence.GenerationType.IDENTITY;

import com.myportfy.account.domain.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/**
 * Refresh token persistido somente como hash SHA-256. O valor cru existe
 * apenas no cookie httpOnly do navegador; vazamento do banco nao entrega
 * sessao utilizavel. Tokens de um mesmo login formam uma familia: a
 * rotacao substitui o token atual e o reuso de um token ja substituido
 * (fora da janela curta de tolerancia a corrida entre abas) revoga a
 * familia inteira.
 */
@Getter
@Setter
@Entity
@Table(name = "refresh_token")
public class RefreshToken {

    @Id
    @GeneratedValue(strategy = IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private User user;

    @Column(name = "family_id", nullable = false, length = 36)
    private String familyId;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    @Column(name = "user_agent", length = 255)
    private String userAgent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    /** Teto absoluto da familia: rotacao nao estende a sessao para sempre. */
    @Column(name = "family_expires_at", nullable = false)
    private LocalDateTime familyExpiresAt;

    @Column(name = "replaced_at")
    private LocalDateTime replacedAt;

    @Column(name = "revoked_at")
    private LocalDateTime revokedAt;

    public RefreshToken() {}

    public RefreshToken(
            User user,
            String familyId,
            String tokenHash,
            String userAgent,
            LocalDateTime createdAt,
            LocalDateTime expiresAt,
            LocalDateTime familyExpiresAt) {
        this.user = user;
        this.familyId = familyId;
        this.tokenHash = tokenHash;
        this.userAgent = userAgent;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
        this.familyExpiresAt = familyExpiresAt;
    }
}
