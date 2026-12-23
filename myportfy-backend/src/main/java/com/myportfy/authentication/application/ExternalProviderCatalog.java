package com.myportfy.authentication.application;

import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.oauth.ExternalProviderRegistry;
import java.util.List;
import org.springframework.stereotype.Service;

/** Provedores de login social habilitados, para as telas. */
@Service
public class ExternalProviderCatalog {

    private final ExternalProviderRegistry registry;

    public ExternalProviderCatalog(ExternalProviderRegistry registry) {
        this.registry = registry;
    }

    public List<ExternalProvider> enabled() {
        return registry.enabled();
    }
}
