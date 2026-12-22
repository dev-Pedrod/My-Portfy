package com.myportfy.platform.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Segredo compartilhado com o proxy {@code /api} da Netlify
 * ({@code EDGE_PROXY_SECRET}).
 *
 * <p>Vazio (padrão) = validação de borda desligada e comportamento
 * atual preservado, para o deploy não derrubar o site antes de a
 * Netlify assinar os requests. Preenchido = o backend só aceita
 * tráfego assinado pela Netlify (header {@code x-nf-sign}), exceto o
 * health check. O mesmo valor precisa existir nos dois lados; o
 * passo a passo de ativação está em {@code docs/edge-proxy.md}.</p>
 */
@ConfigurationProperties("edge")
public record EdgeProxyProperties(String proxySecret) {

    public boolean enabled() {
        return proxySecret != null && !proxySecret.isBlank();
    }
}
