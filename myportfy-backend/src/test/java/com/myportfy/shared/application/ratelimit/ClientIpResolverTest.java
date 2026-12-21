package com.myportfy.shared.application.ratelimit;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ClientIpResolverTest {

    // 2 proxies confiáveis: Netlify + balanceador do Render.
    private final ClientIpResolver resolver = new ClientIpResolver(
            new RateLimitProperties(2, 10_000, 5, 20, 5, 20,
                    120, 30, 60, 20, 10, 4));

    @Test
    void resolveClienteAtrasDosDoisProxies() {
        // XFF = cliente, egress da Netlify; remoteAddr = balanceador.
        assertThat(resolver.resolve("203.0.113.7, 198.51.100.2", "10.0.0.1"))
                .isEqualTo("203.0.113.7");
    }

    @Test
    void variarXForwardedForInventadoNaoEscapa() {
        // O cliente inventa o começo da cadeia; os proxies acrescentam
        // o IP real depois. Variar o trecho inventado não muda a chave.
        assertThat(resolver.resolve("1.1.1.1, 203.0.113.7, 198.51.100.2", "10.0.0.1"))
                .isEqualTo("203.0.113.7");
        assertThat(resolver.resolve("9.9.9.9, 203.0.113.7, 198.51.100.2", "10.0.0.1"))
                .isEqualTo("203.0.113.7");
    }

    @Test
    void semHeaderValeRemoteAddr() {
        assertThat(resolver.resolve(null, "203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(resolver.resolve("  ", "203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test
    void entradaInvalidaInvalidaOHeaderInteiro() {
        assertThat(resolver.resolve("nao-e-ip, 198.51.100.2", "203.0.113.7"))
                .isEqualTo("203.0.113.7");
        assertThat(resolver.resolve("999.1.1.1, 198.51.100.2", "203.0.113.7"))
                .isEqualTo("203.0.113.7");
    }

    @Test
    void ipv6AgrupadoPor64() {
        assertThat(resolver.resolve(
                "2001:db8:abcd:1234:1111:2222:3333:4444, 198.51.100.2", "10.0.0.1"))
                .isEqualTo("2001:db8:abcd:1234::/64");
        // Mesmo /64, bits baixos diferentes: mesma chave.
        assertThat(resolver.resolve(
                "2001:db8:abcd:1234:ffff:eeee:dddd:cccc, 198.51.100.2", "10.0.0.1"))
                .isEqualTo("2001:db8:abcd:1234::/64");
    }
}
