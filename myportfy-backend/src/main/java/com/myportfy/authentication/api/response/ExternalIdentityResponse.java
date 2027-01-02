package com.myportfy.authentication.api.response;

import com.myportfy.authentication.domain.ExternalIdentity;
import java.time.LocalDateTime;

/**
 * Vínculo externo como a tela de contas conectadas exibe: provedor,
 * e-mail informado no vínculo e a data do vínculo. Sem id do provedor
 * nem dado interno.
 */
public record ExternalIdentityResponse(String provider, String emailAtLink, LocalDateTime linkedAt) {

    public static ExternalIdentityResponse from(ExternalIdentity identity) {
        return new ExternalIdentityResponse(
                identity.getProvider().name(), identity.getEmailAtLink(), identity.getCreatedAt());
    }
}
