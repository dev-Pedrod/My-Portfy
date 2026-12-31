package com.myportfy.platform.infrastructure.config;

import java.util.concurrent.Executor;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;
import org.springframework.boot.autoconfigure.task.TaskExecutionProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.AsyncConfigurer;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Executor dos {@code @Async} (hoje, o envio de e-mails). Os tamanhos
 * vêm das propriedades documentadas {@code spring.task.execution.pool}
 * (envs {@code ASYNC_CORE_SIZE}/{@code ASYNC_MAX_SIZE}/
 * {@code ASYNC_QUEUE_CAPACITY}, padrão 2/4/50 de
 * {@code docs/jvm-render.md}): a #1169 achou esta classe com 4/10/500
 * fixos no código, ignorando as propriedades — até 6 threads a mais
 * que o orçamento de memória do Render free e uma fila de 500 tarefas
 * retidas que ninguém tinha contado.
 */
@Configuration
@EnableAsync
public class AsyncConfig implements AsyncConfigurer {

    private final TaskExecutionProperties properties;

    public AsyncConfig(TaskExecutionProperties properties) {
        this.properties = properties;
    }

    @Override
    public Executor getAsyncExecutor() {
        TaskExecutionProperties.Pool pool = properties.getPool();
        ThreadPoolTaskExecutor taskExecutor = new ThreadPoolTaskExecutor();
        taskExecutor.setCorePoolSize(pool.getCoreSize());
        taskExecutor.setMaxPoolSize(pool.getMaxSize());
        taskExecutor.setQueueCapacity(pool.getQueueCapacity());
        taskExecutor.setThreadNamePrefix("Async-thread");
        taskExecutor.initialize();
        return taskExecutor;
    }

    @Override
    public AsyncUncaughtExceptionHandler getAsyncUncaughtExceptionHandler() {
        return new AsyncExceptionHandler();
    }
}
