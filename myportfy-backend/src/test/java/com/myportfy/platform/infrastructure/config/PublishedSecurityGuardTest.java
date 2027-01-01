package com.myportfy.platform.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.authentication.infrastructure.CookieProperties;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.mock.env.MockEnvironment;

/**
 * #1225: fora de local/teste (PUBLISHED_ENV=true), a subida falha
 * sem COOKIE_SECURE=true e sem EDGE_PROXY_SECRET; com os dois, e
 * fora do ambiente publicado, a guarda não interfere.
 */
class PublishedSecurityGuardTest {

    private MockEnvironment environment(boolean published) {
        MockEnvironment env = new MockEnvironment();
        env.setProperty("published.env", String.valueOf(published));
        return env;
    }

    private CookieProperties cookies(boolean secure) {
        return new CookieProperties(secure, "Lax", "/auth");
    }

    @Test
    void foraDoPublicadoNaoExigeNada() {
        assertThatCode(() ->
                        new PublishedSecurityGuard(environment(false), cookies(false), new EdgeProxyProperties(null)))
                .doesNotThrowAnyException();
    }

    @Test
    void publicadoSemCookieSecureFalha() {
        assertThatThrownBy(() -> new PublishedSecurityGuard(
                        environment(true), cookies(false), new EdgeProxyProperties("segredo")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("COOKIE_SECURE");
    }

    @Test
    void publicadoSemEdgeSecretFalha() {
        assertThatThrownBy(() ->
                        new PublishedSecurityGuard(environment(true), cookies(true), new EdgeProxyProperties(" ")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("EDGE_PROXY_SECRET");
    }

    @Test
    void publicadoComOsDoisSobe() {
        assertThatCode(() -> new PublishedSecurityGuard(
                        environment(true), cookies(true), new EdgeProxyProperties("segredo")))
                .doesNotThrowAnyException();
    }

    @Test
    void ambientePadraoNaoEhPublicado() {
        // Sem a propriedade, o padrão é não-publicado (local/teste).
        assertThatCode(() -> new PublishedSecurityGuard(
                        new StandardEnvironment(), cookies(false), new EdgeProxyProperties(null)))
                .doesNotThrowAnyException();
    }
}
