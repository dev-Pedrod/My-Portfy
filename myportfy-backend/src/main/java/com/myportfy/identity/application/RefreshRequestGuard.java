package com.myportfy.identity.application;

import com.myportfy.shared.domain.SessionExpiredException;
import com.myportfy.shared.infrastructure.config.AppProperties;
import org.springframework.stereotype.Component;

/**
 * Protecao CSRF do endpoint de refresh: exige header customizado
 * (formulario cross-site nao define header) e, quando o navegador
 * manda Origin, ela precisa ser a do front. Fica na camada de
 * aplicacao para o controller (api) nao depender de infrastructure,
 * onde vivem as properties de configuracao.
 */
@Component
public class RefreshRequestGuard {

    private final String allowedOrigin;

    public RefreshRequestGuard(AppProperties appProperties) {
        this.allowedOrigin = appProperties.frontBaseUrl();
    }

    public void assertAllowed(String requestedWith, String origin) {
        if (requestedWith == null
                || (origin != null && !origin.equals(allowedOrigin))) {
            throw new SessionExpiredException();
        }
    }
}
