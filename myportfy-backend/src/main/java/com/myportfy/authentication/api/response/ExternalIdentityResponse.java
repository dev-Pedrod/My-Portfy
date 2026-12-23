package com.myportfy.authentication.api.response;

import com.myportfy.authentication.domain.ExternalIdentity;
import java.time.LocalDateTime;

/**
 * Vínculo externo como a tela de contas conectadas exibe: provedor,
 * e-mail informado no vínculo e datas. Sem id do provedor nem dado
 * interno.
 */
public record ExternalIdentityResponse(
        String provider, String emailAtLink, boolean emailVerified, LocalDateTime linkedAt, LocalDateTime lastLoginAt) {

    public static ExternalIdentityResponse from(ExternalIdentity identity) {
        return new ExternalIdentityResponse(
                identity.getProvider().name(),
                identity.getEmailAtLink(),
                identity.isEmailVerified(),
                identity.getCreatedAt(),
                identity.getLastLoginAt());
    }
}
