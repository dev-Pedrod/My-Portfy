package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.account.infrastructure.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * O cache de versao nao pode recusar token vigente: desencontro com
 * o cache relê a versao do banco (fonte da verdade) antes de decidir.
 * Era a causa do 401 intermitente em acao autenticada (registrar
 * reacao) e das falhas de CI dependentes de ordem de teste, quando o
 * cache guardava versao maior que a persistida para aquele ID.
 */
class TokenVersionRegistryTest {

    private final UserRepository users = mock(UserRepository.class);
    private final TokenVersionRegistry registry = new TokenVersionRegistry(users);

    // Regressão da #279 — coberto por este teste (auditoria #734).
    @Test
    void cacheAdiantadoNaoRecusaTokenVigente() {
        // Cache lembra bump (tv=1) que o banco nao tem para este ID.
        registry.bump(55L, 1L);
        when(users.findTokenVersionById(55L)).thenReturn(Optional.of(0L));

        assertThat(registry.isCurrent(55L, 0L)).isTrue();
        // Cache corrigido: a proxima checagem nao paga query.
        assertThat(registry.isCurrent(55L, 0L)).isTrue();
        verify(users, times(1)).findTokenVersionById(55L);
    }

    @Test
    void tokenRevogadoContinuaRecusado() {
        registry.bump(7L, 1L);
        when(users.findTokenVersionById(7L)).thenReturn(Optional.of(1L));

        assertThat(registry.isCurrent(7L, 0L)).isFalse();
        assertThat(registry.isCurrent(7L, 1L)).isTrue();
    }

    @Test
    void caminhoQuenteNaoConsultaBanco() {
        registry.recordCurrent(9L, 3L);

        assertThat(registry.isCurrent(9L, 3L)).isTrue();
        verify(users, times(0)).findTokenVersionById(9L);
    }

    @Test
    void usuarioInexistenteNaoAutentica() {
        when(users.findTokenVersionById(404L)).thenReturn(Optional.empty());

        assertThat(registry.isCurrent(404L, 0L)).isFalse();
        assertThat(registry.isCurrent(null, 0L)).isFalse();
    }
}
