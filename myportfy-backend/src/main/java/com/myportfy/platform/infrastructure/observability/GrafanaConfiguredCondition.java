package com.myportfy.platform.infrastructure.observability;

import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.type.AnnotatedTypeMetadata;

/**
 * Liga a exportação OTLP somente com endpoint, instance id e token
 * do Grafana Cloud preenchidos (envs GRAFANA_CLOUD_*). Valor vazio
 * conta como não configurado — é o padrão plug-and-play do projeto.
 */
class GrafanaConfiguredCondition implements Condition {

    @Override
    public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
        var env = context.getEnvironment();
        return present(env.getProperty("grafana.otlp-endpoint"))
                && present(env.getProperty("grafana.instance-id"))
                && present(env.getProperty("grafana.api-token"));
    }

    private static boolean present(String value) {
        return value != null && !value.isBlank();
    }
}
