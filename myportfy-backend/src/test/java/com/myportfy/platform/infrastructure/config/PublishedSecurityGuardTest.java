package com.myportfy.platform.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.mock.env.MockEnvironment;

/**
 * #1225: fora de local/teste (PUBLISHED_ENV=true), a subida falha
 * sem COOKIE_SECURE=true e sem EDGE_PROXY_SECRET; com os dois, e
 * fora do ambiente publicado, a guarda não interfere.
 */
class PublishedSecurityGuardTest {

    private MockEnvironment environment(boolean published, boolean cookieSecure) {
        MockEnvironment env = new MockEnvironment();
        env.setProperty("published.env", String.valueOf(published));
        env.setProperty("cookie.secure", String.valueOf(cookieSecure));
        return env;
    }

    @Test
    void foraDoPublicadoNaoExigeNada() {
        assertThatCode(() -> new PublishedSecurityGuard(environment(false, false), new EdgeProxyProperties(null)))
                .doesNotThrowAnyException();
    }

    @Test
    void publicadoSemCookieSecureFalha() {
        assertThatThrownBy(
                        () -> new PublishedSecurityGuard(environment(true, false), new EdgeProxyProperties("segredo")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("COOKIE_SECURE");
    }

    @Test
    void publicadoSemEdgeSecretFalha() {
        assertThatThrownBy(
                        () -> new PublishedSecurityGuard(environment(true, true), new EdgeProxyProperties(" ")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("EDGE_PROXY_SECRET");
    }

    @Test
    void publicadoComOsDoisSobe() {
        assertThatCode(
                        () -> new PublishedSecurityGuard(environment(true, true), new EdgeProxyProperties("segredo")))
                .doesNotThrowAnyException();
    }

    @Test
    void ambientePadraoNaoEhPublicado() {
        // Sem a propriedade, o padrão é não-publicado (local/teste).
        assertThatCode(() -> new PublishedSecurityGuard(new StandardEnvironment(), new EdgeProxyProperties(null)))
                .doesNotThrowAnyException();
    }
}
