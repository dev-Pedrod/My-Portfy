package com.myportfy.authentication.infrastructure.oauth;

import com.myportfy.authentication.domain.ExternalProvider;

/**
 * Tentativa de login social em andamento entre o início e o
 * callback: provedor, state, verificador PKCE, nonce, intenção
 * (entrar ou vincular à conta da sessão) e, no vínculo, o dono.
 * Mora no cookie assinado por no máximo 10 minutos.
 */
public record PendingAuthorization(
        ExternalProvider provider,
        String state,
        String codeVerifier,
        String nonce,
        boolean link,
        Long userId,
        long expiresAtEpochSeconds) {

    public boolean expired(long nowEpochSeconds) {
        return nowEpochSeconds > expiresAtEpochSeconds;
    }
}
