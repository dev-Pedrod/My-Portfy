package com.myportfy.authentication.infrastructure.security;

import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.shared.domain.ServiceBusyException;
import java.util.concurrent.Semaphore;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * Bulkhead dos hashes de senha: BCrypt é amplificador de CPU, então só
 * {@code hashPermits} hashes rodam ao mesmo tempo. Quem chega com o
 * semáforo cheio recebe 503 + Retry-After na hora, sem enfileirar —
 * login/cadastro em rajada não saturam a instância nem derrubam as
 * rotas baratas (feed, portfólio) junto.
 */
@Component
public class PasswordHashBulkhead {

    private final Semaphore permits;

    public PasswordHashBulkhead(RateLimitProperties properties) {
        this.permits = new Semaphore(Math.max(1, properties.hashPermits()));
    }

    public <T> T execute(Supplier<T> hash) {
        if (!permits.tryAcquire()) {
            throw new ServiceBusyException();
        }
        try {
            return hash.get();
        } finally {
            permits.release();
        }
    }
}
