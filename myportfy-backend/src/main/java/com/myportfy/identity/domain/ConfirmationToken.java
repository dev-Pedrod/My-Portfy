package com.myportfy.identity.domain;
import com.myportfy.shared.domain.DomainEntity;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

@Entity(name = "_ConfirmationToken" )
@Getter
@Setter
@NoArgsConstructor
public class ConfirmationToken extends DomainEntity{

    @NotNull
    private String token;
    @NotNull
    private LocalDateTime expiresAt;
    private LocalDateTime confirmedAt;
    private String userEmail; //only for user reactivation tokens
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "_user_id")
    private User user;

    public ConfirmationToken(String token, LocalDateTime expiresAt, User user) {
        super();
        this.token = token;
        this.expiresAt = expiresAt;
        this.user = user;
    }

    public ConfirmationToken(String token, LocalDateTime expiresAt, String userEmail) {
        super();
        this.token = token;
        this.expiresAt = expiresAt;
        this.userEmail = userEmail;
    }
}
