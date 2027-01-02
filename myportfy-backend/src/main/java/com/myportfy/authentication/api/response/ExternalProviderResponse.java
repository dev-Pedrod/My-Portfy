package com.myportfy.authentication.api.response;

import com.myportfy.authentication.domain.ExternalProvider;

/** Provedor habilitado, para as telas montarem as opções de entrada/vínculo. */
public record ExternalProviderResponse(String provider) {

    public static ExternalProviderResponse from(ExternalProvider provider) {
        return new ExternalProviderResponse(provider.name());
    }
}
