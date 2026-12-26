package com.myportfy.authentication.application;

import com.myportfy.account.infrastructure.UserRepository;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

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
 *
 * <p>O banco e a fonte da verdade: se a claim nao bate com o cache,
 * a versao e relida do banco antes de recusar. Sem isso, um cache
 * adiantado em relacao ao banco (bump de outra instancia/deploy, ID
 * reusado apos restore ou entre contextos de teste que compartilham
 * o processo) recusava com 401 ate token recem-emitido no login, e
 * a acao do usuario (ex.: registrar reacao) quebrava sem a sessao
 * ter expirado. A releitura so acontece no desencontro, fora do
 * caminho quente.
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
        Long cached = versions.get(userId);
        if (cached != null && cached == tokenVersion) {
            return true;
        }
        // Desencontro (ou primeira vez): o banco decide e o cache
        // volta a refletir a versao persistida.
        long current = users.findTokenVersionById(userId).orElse(-1L);
        versions.put(userId, current);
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
