package com.myportfy.platform.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.Executor;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.task.TaskExecutionProperties;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Regressão da #1169: o {@link AsyncConfig} ignorava as propriedades
 * documentadas e fixava core 4, máx. 10 e fila 500 no código, contra
 * o 2/4/50 de {@code spring.task.execution.pool} (e de
 * {@code docs/jvm-render.md}) — threads e fila retida fora do
 * orçamento de memória do Render free. Este teste prova que o
 * executor nasce das propriedades: os padrões do Boot são outros
 * (core 8, máx. e fila ilimitados), então 2/4/50 só aparecem se a
 * ligação existir.
 */
class AsyncConfigTest {

    @Test
    void executorAssincronoNasceDasPropriedadesDocumentadas() {
        TaskExecutionProperties properties = new TaskExecutionProperties();
        properties.getPool().setCoreSize(2);
        properties.getPool().setMaxSize(4);
        properties.getPool().setQueueCapacity(50);

        Executor executor = new AsyncConfig(properties).getAsyncExecutor();

        ThreadPoolTaskExecutor taskExecutor = (ThreadPoolTaskExecutor) executor;
        assertThat(taskExecutor.getCorePoolSize())
                .as("core de spring.task.execution.pool")
                .isEqualTo(2);
        assertThat(taskExecutor.getMaxPoolSize())
                .as("máx. de spring.task.execution.pool")
                .isEqualTo(4);
        assertThat(taskExecutor.getThreadPoolExecutor().getQueue().remainingCapacity())
                .as("fila de spring.task.execution.pool (vazia: capacidade restante é a capacidade)")
                .isEqualTo(50);
        taskExecutor.shutdown();
    }
}
