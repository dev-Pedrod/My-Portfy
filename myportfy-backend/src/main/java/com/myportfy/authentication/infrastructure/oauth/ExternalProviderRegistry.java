package com.myportfy.authentication.infrastructure.oauth;

import com.myportfy.authentication.application.ExternalIdentityProvider;
import com.myportfy.authentication.domain.ExternalProvider;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Adaptadores de provedor registrados como beans. Provedor sem
 * adaptador (sem env, ou real ainda não implementado) está
 * desabilitado: não aparece na lista pública nem aceita fluxo.
 */
@Component
public class ExternalProviderRegistry {

    private final Map<ExternalProvider, ExternalIdentityProvider> adapters = new EnumMap<>(ExternalProvider.class);

    public ExternalProviderRegistry(List<ExternalIdentityProvider> providers) {
        providers.forEach(adapter -> adapters.put(adapter.provider(), adapter));
    }

    public Optional<ExternalIdentityProvider> find(ExternalProvider provider) {
        return Optional.ofNullable(adapters.get(provider));
    }

    public List<ExternalProvider> enabled() {
        return List.copyOf(adapters.keySet());
    }
}
