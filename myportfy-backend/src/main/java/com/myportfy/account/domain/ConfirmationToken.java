package com.myportfy.account.domain;

import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Token de e-mail (confirmação de conta, reset de senha, reativação
 * e troca de e-mail) persistido somente como hash SHA-256, como o
 * refresh token (#1119). O valor cru existe apenas no link enviado
 * por e-mail; vazamento do banco não entrega link utilizável. Os
 * construtores recebem o valor cru e guardam só o hash dele: a
 * entidade nunca carrega o token em texto claro.
 */
@Entity(name = "_ConfirmationToken")
@Getter
@Setter
@NoArgsConstructor
public class ConfirmationToken extends DomainEntity {

    @NotNull
    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @NotNull
    private LocalDateTime expiresAt;

    private LocalDateTime confirmedAt;
    private String userEmail; // only for user reactivation tokens

    @Enumerated(EnumType.STRING)
    private TokenPurpose purpose;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "_user_id")
    private User user;

    public ConfirmationToken(String token, LocalDateTime expiresAt, User user, TokenPurpose purpose) {
        super();
        this.tokenHash = hashOf(token);
        this.expiresAt = expiresAt;
        this.user = user;
        this.purpose = purpose;
    }

    public ConfirmationToken(String token, LocalDateTime expiresAt, String userEmail, TokenPurpose purpose) {
        super();
        this.tokenHash = hashOf(token);
        this.expiresAt = expiresAt;
        this.userEmail = userEmail;
        this.purpose = purpose;
    }

    /** SHA-256 hexadecimal do token cru: é o que o banco guarda e o que a busca compara. */
    public static String hashOf(String token) {
        try {
            return HexFormat.of()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponivel nesta JVM.", e);
        }
    }
}
