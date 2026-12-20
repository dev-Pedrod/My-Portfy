package com.myportfy.shared.infrastructure.observability;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * Exportação de métricas para o Grafana Cloud (OTLP), opcional e
 * plug-and-play como os provedores de e-mail/imagem: sem as três
 * variáveis de ambiente a aplicação sobe igual e nada é exportado.
 *
 * <ul>
 *   <li>{@code GRAFANA_CLOUD_OTLP_ENDPOINT}: URL completa de métricas
 *       do gateway OTLP da stack, ex.:
 *       {@code https://otlp-gateway-<regiao>.grafana.net/otlp/v1/metrics}</li>
 *   <li>{@code GRAFANA_CLOUD_INSTANCE_ID}: id numérico da instância
 *       (Connections &gt; OTLP na stack do Grafana Cloud)</li>
 *   <li>{@code GRAFANA_CLOUD_API_TOKEN}: token de access policy com
 *       escrita de métricas; nunca vai para o repositório nem log</li>
 * </ul>
 */
@ConfigurationProperties("grafana")
public record GrafanaProperties(String otlpEndpoint, String instanceId, String apiToken) {

    /** Exportação só liga com as três envs preenchidas. */
    public boolean enabled() {
        return present(otlpEndpoint) && present(instanceId) && present(apiToken);
    }

    private static boolean present(String value) {
        return value != null && !value.isBlank();
    }

    /** Header {@code Authorization: Basic base64(instanceId:token)} do Grafana Cloud. */
    String authorizationHeader() {
        String credentials = instanceId.trim() + ":" + apiToken.trim();
        return "Basic " + Base64.getEncoder()
                .encodeToString(credentials.getBytes(StandardCharsets.UTF_8));
    }

    /** Token nunca aparece em log/toString. */
    @Override
    public String toString() {
        return "GrafanaProperties[enabled=" + enabled() + "]";
    }
}
