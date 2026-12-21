package com.myportfy.shared.infrastructure.observability;

import com.myportfy.shared.infrastructure.cache.DistributedCache;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.binder.MeterBinder;
import io.micrometer.core.instrument.binder.system.DiskSpaceMetrics;
import jakarta.persistence.EntityManagerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.File;

/**
 * Banco, Redis e infraestrutura no mesmo painel (etapa 3):
 * estatisticas do Hibernate (queries, sessoes, cache de segundo
 * nivel), disco do container e INFO do Redis (memoria, clientes,
 * comandos, chaves) via gauges que so consultam na exportacao.
 * Sem Redis configurado os gauges de Redis ficam em -1/0 e nada
 * quebra; cardinalidade fixa, sem label por chave/query.
 */
@Configuration
public class InfraMetricsConfig {

    @Bean
    public MeterBinder hibernateMetrics(EntityManagerFactory emf) {
        var stats = emf.unwrap(org.hibernate.SessionFactory.class).getStatistics();
        return registry -> {
            Gauge.builder("hibernate.query.executions", stats,
                    org.hibernate.stat.Statistics::getQueryExecutionCount).register(registry);
            Gauge.builder("hibernate.query.slowest.ms", stats,
                    org.hibernate.stat.Statistics::getQueryExecutionMaxTime).register(registry);
            Gauge.builder("hibernate.session.opened", stats,
                    org.hibernate.stat.Statistics::getSessionOpenCount).register(registry);
            Gauge.builder("hibernate.entity.loads", stats,
                    org.hibernate.stat.Statistics::getEntityLoadCount).register(registry);
            Gauge.builder("hibernate.entity.fetches", stats,
                    org.hibernate.stat.Statistics::getEntityFetchCount).register(registry);
            Gauge.builder("hibernate.cache.hits", stats,
                    org.hibernate.stat.Statistics::getSecondLevelCacheHitCount).register(registry);
            Gauge.builder("hibernate.cache.misses", stats,
                    org.hibernate.stat.Statistics::getSecondLevelCacheMissCount).register(registry);
            Gauge.builder("hibernate.transaction.count", stats,
                    org.hibernate.stat.Statistics::getTransactionCount).register(registry);
            Gauge.builder("hibernate.connection.obtained", stats,
                    org.hibernate.stat.Statistics::getConnectCount).register(registry);
        };
    }

    @Bean
    public MeterBinder diskMetrics() {
        return new DiskSpaceMetrics(new File("."));
    }

    @Bean
    public MeterBinder redisMetrics(DistributedCache cache) {
        return registry -> {
            Gauge.builder("myportfy.redis.memory.used", cache,
                            c -> c.redisInfo("used_memory"))
                    .description("Memoria usada pelo Redis (bytes); -1 sem Redis")
                    .register(registry);
            Gauge.builder("myportfy.redis.clients.connected", cache,
                            c -> c.redisInfo("connected_clients"))
                    .description("Clientes conectados ao Redis; -1 sem Redis")
                    .register(registry);
            Gauge.builder("myportfy.redis.commands.processed", cache,
                            c -> c.redisInfo("total_commands_processed"))
                    .description("Comandos processados pelo Redis; -1 sem Redis")
                    .register(registry);
            Gauge.builder("myportfy.redis.keys", cache, DistributedCache::redisKeys)
                    .description("Chaves no banco Redis atual; -1 sem Redis")
                    .register(registry);
            Gauge.builder("myportfy.redis.evicted.keys", cache,
                            c -> c.redisInfo("evicted_keys"))
                    .description("Chaves removidas por eviction; -1 sem Redis")
                    .register(registry);
        };
    }
}
