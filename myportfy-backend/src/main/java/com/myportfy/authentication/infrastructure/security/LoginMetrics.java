package com.myportfy.authentication.infrastructure.security;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

/**
 * Contadores de login por desfecho ({@code myportfy.auth.logins}).
 * Só o desfecho vira label: nunca usuário, IP ou identificador.
 * Instanciado pela {@code SecurityConfig} junto do filtro de login.
 */
class LoginMetrics {

    private final Counter success;
    private final Counter failure;
    private final Counter throttled;

    LoginMetrics(MeterRegistry meters) {
        this.success = loginCounter(meters, "success");
        this.failure = loginCounter(meters, "failure");
        this.throttled = loginCounter(meters, "throttled");
    }

    private static Counter loginCounter(MeterRegistry meters, String outcome) {
        return Counter.builder("myportfy.auth.logins")
                .description("Tentativas de login por desfecho")
                .tag("outcome", outcome)
                .register(meters);
    }

    void success() {
        success.increment();
    }

    void failure() {
        failure.increment();
    }

    void throttled() {
        throttled.increment();
    }
}
