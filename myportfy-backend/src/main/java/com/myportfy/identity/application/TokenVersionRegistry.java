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
     * Registra a versao vigente no login/refresh (evita a query de
     * carga no caminho quente). Nunca regride: um login concorrente
     * com a versao anterior nao pode desfazer um bump ja aplicado.
     */
    public void recordCurrent(Long userId, long newVersion) {
        versions.merge(userId, newVersion, Math::max);
    }

    /**
     * Bump da troca/reset de senha: a nova versao (ja incrementada e
     * persistida no banco) passa a ser a unica vigente, entao access
     * JWT emitido com a claim {@code tv} anterior deixa de autenticar
     * na hora. Monotonico pelo mesmo motivo do {@link #recordCurrent}.
     */
    public void bump(Long userId, long newVersion) {
        versions.merge(userId, newVersion, Math::max);
    }
}
