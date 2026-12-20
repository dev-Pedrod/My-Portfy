package com.myportfy.identity.application;

import com.myportfy.identity.infrastructure.UserRepository;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;

/**
 * Versao atual de token por usuario, para revogar access JWTs ja
 * emitidos quando a senha muda (claim {@code tv}).
 *
 * <p>Cache em memoria: a primeira requisicao de cada usuario apos o
 * boot le a versao do banco (1 query de projecao) e as seguintes nao
 * pagam query de autenticacao, preservando o orcamento do caminho
 * quente. A troca de senha atualiza banco e cache na mesma operacao.
 * Como o rate limiter, vale por instancia (deploy atual: uma); com
 * varias instancias, outra instancia so enxerga o bump apos reiniciar
 * ou expirar o access curto (15 min).
 */
@Component
public class TokenVersionRegistry {

    private final UserRepository users;
    private final ConcurrentHashMap<Long, Long> versions = new ConcurrentHashMap<>();

    public TokenVersionRegistry(UserRepository users) {
        this.users = users;
    }

    public boolean isCurrent(Long userId, long tokenVersion) {
        if (userId == null) {
            return false;
        }
        Long current = versions.computeIfAbsent(userId,
                id -> users.findTokenVersionById(id).orElse(-1L));
        return current == tokenVersion;
    }

    /**
     * Registra a versao vigente: no login/refresh (evita a query de
     * carga no caminho quente) e na troca/reset de senha, junto do
     * incremento no banco.
     */
    public void recordCurrent(Long userId, long newVersion) {
        versions.put(userId, newVersion);
    }
}
