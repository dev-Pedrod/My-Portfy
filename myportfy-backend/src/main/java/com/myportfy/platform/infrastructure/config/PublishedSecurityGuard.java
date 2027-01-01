package com.myportfy.platform.infrastructure.config;

import com.myportfy.authentication.infrastructure.CookieProperties;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * #1225: ambiente publicado não sobe com segurança desligada.
 *
 * <p>Os defaults de desenvolvimento são permissivos de propósito
 * (COOKIE_SECURE=false para o http local; EDGE_PROXY_SECRET vazio
 * desliga a validação de borda), mas no ambiente publicado a
 * ausência deles era silenciosa: o sistema subia aberto e só
 * avisava em log. Com {@code PUBLISHED_ENV=true} no ambiente (o
 * Render e a futura hospedagem definem), a subida FALHA sem
 * COOKIE_SECURE=true e sem EDGE_PROXY_SECRET definido. Local e
 * testes (perfis test/e2e, sem a variável) não são afetados.
 */
@Component
public class PublishedSecurityGuard {

    public PublishedSecurityGuard(Environment environment, CookieProperties cookies, EdgeProxyProperties edge) {
        boolean published = environment.getProperty("published.env", Boolean.class, false);
        if (!published) {
            return;
        }
        if (!cookies.secure()) {
            throw new IllegalStateException(
                    "Ambiente publicado exige COOKIE_SECURE=true; sem ele o cookie de autenticação trafega sem a flag Secure.");
        }
        if (!edge.enabled()) {
            throw new IllegalStateException(
                    "Ambiente publicado exige EDGE_PROXY_SECRET definido; sem ele a validação de borda fica desligada.");
        }
    }
}
