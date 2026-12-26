package com.myportfy.platform.infrastructure.config;

import java.lang.reflect.Method;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;
import org.springframework.stereotype.Component;

@Component
public class AsyncExceptionHandler implements AsyncUncaughtExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(AsyncExceptionHandler.class);

    @Override
    public void handleUncaughtException(Throwable ex, Method method, Object... params) {
        // Só o nome do método e a exceção: valores dos parâmetros podem
        // carregar dados sensíveis e não vão para o log.
        log.error("Uncaught exception in async method {}", method.getName(), ex);
    }
}
